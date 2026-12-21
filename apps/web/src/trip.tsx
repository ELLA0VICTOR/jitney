import { select } from "@jitney/core";
import type { Pledge } from "@jitney/bindings/jitney";
import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { clockTime, jny, parseJny } from "./format";
import { getPledgePage, writeTrip, type TripSnapshot } from "./network";
import {
  ActionStatus, Copy, ErrorLine, Fact, Facts, SeatPlan, TimeRemaining, UnlockHint,
  parseTripId, useAction, useTrip,
} from "./ui";
import { useWallets } from "./wallets";

export function TripRoute() {
  const { id } = useParams();
  const { search } = useLocation();
  const tripId = parseTripId(id);
  if (tripId === undefined) return <section className="page">
    <h1>Trip not found</h1><Link className="text-link" to="/">Back to Jitney</Link>
  </section>;
  return <TripPage key={id} id={tripId} initialCap={new URLSearchParams(search).get("cap") || ""} />;
}

function TripPage({ id, initialCap }: { id: bigint; initialCap: string }) {
  const { snapshot, error, refresh, timestamp } = useTrip(id);
  const wallets = useWallets();
  const action = useAction();
  const historyAction = useAction();
  const [capInput, setCapInput] = useState(initialCap);
  const [oldRows, setOldRows] = useState<Pledge[]>([]);
  const [nextPage, setNextPage] = useState(0);

  const rows = useMemo(() => {
    const merged = new Map(oldRows.map((pledge) => [pledge.order, pledge]));
    for (const pledge of snapshot?.pledges ?? []) merged.set(pledge.order, pledge);
    return [...merged.values()].sort((a, b) => a.order - b.order);
  }, [oldRows, snapshot?.pledges]);

  if (!snapshot) return <section className="page">
    <Link to="/" className="text-link back">← Jitney</Link>
    <h1>Trip <span className="mono">#{id.toString()}</span></h1>
    {error ? <ErrorLine error={error} retry={() => void refresh()} /> : <p className="quiet" aria-live="polite">Reading Testnet…</p>}
  </section>;

  const { trip, pledges, preview, ledger } = snapshot;
  const lock = Number(trip.lock_time);
  const closed = trip.status.tag === "Closed";
  const active = pledges.filter((pledge) => pledge.active);
  const caps = active.map((pledge) => pledge.cap);
  const selection = select(trip.quote, caps, trip.capacity);
  const projected = new Map(active.map((pledge, index) => [
    pledge.order, { seated: selection.seated.includes(index), charge: selection.charges[index] },
  ]));
  const mine = active.find((pledge) => pledge.rider === wallets.address);
  const canPledge = !closed && ledger.timestamp < lock;
  const canClose = !closed && ledger.timestamp >= Number(trip.deadline);
  const cap = parseJny(capInput);
  const validCap = cap !== null && cap <= trip.quote;
  const outcome = validCap && canPledge && !mine && !preview.full
    ? select(trip.quote, [...caps, cap], trip.capacity) : undefined;
  const closeAt = Number(trip.deadline);

  return <section className="page">
    <div className="page-nav">
      <Link className="text-link" to="/">← Jitney</Link>
      <Link className="text-link" to={`/t/${id}/receipts`}>Receipts →</Link>
    </div>
    <div className="trip-title">
      <span className="quiet">Trip <span className="mono">#{id.toString()}</span></span>
      <h1>{trip.title || "Shared booking"}</h1>
    </div>
    {error && <ErrorLine error={error} retry={() => void refresh()} />}
    <div className="trip-dashboard">
      <SeatPlan capacity={trip.capacity} seated={preview.seated_if_closed_now}
        waiting={Math.max(0, preview.active_pledges - preview.seated_if_closed_now)} />
      <Facts>
        <Fact label="Operator quote">{jny(trip.quote)}</Fact>
        <Fact label="Seats filled">{preview.seated_if_closed_now} / {trip.capacity}</Fact>
        <Fact label="Pledges">{preview.active_pledges} / {trip.max_pledges}</Fact>
        <Fact label={closed ? "Max share paid" : "Per seat right now"}>
          {preview.seated_if_closed_now ? jny(preview.max_share_if_closed_now) : "Pending"}
        </Fact>
        <Fact label="Join closes in">{closed ? "Ended" : <TimeRemaining deadline={trip.lock_time} now={timestamp} />}</Fact>
        <Fact label="Trip closes in">{closed ? "Closed" : <TimeRemaining deadline={trip.deadline} now={timestamp} />}</Fact>
        <Fact label="Ledger">{ledger.number}</Fact>
      </Facts>
    </div>
    {!closed && <UnlockHint snapshot={snapshot} />}
    {!closed && <section className="trip-action">
      <h2>{canPledge ? "Pledge a seat" : "Close the trip"}</h2>
      {canPledge && mine ? <>
        <p>You pledged <span className="mono">{jny(mine.cap)}</span>.</p>
        <button type="button" className="button secondary" disabled={action.busy} onClick={() => void action.run(async (notice) => {
          const rider = await wallets.activeSigner(notice);
          await writeTrip(rider, "withdraw", { trip_id: id, rider: rider.address }, "Withdrawing pledge", notice);
          await refresh();
        }, lock)}>Withdraw pledge</button>
      </> : canPledge && !preview.full ? <form className="join-form" onSubmit={(event) => {
        event.preventDefault();
        void action.run(async (notice) => {
          if (!validCap) throw new Error("Enter a cap above zero and no larger than the quote.");
          const rider = await wallets.activeSigner(notice);
          await writeTrip(rider, "join", { trip_id: id, rider: rider.address, cap }, "Joining trip", notice);
          await refresh();
        }, lock);
      }}>
        <label>Your maximum (JNY)<input type="text" inputMode="decimal" value={capInput}
          onChange={(event) => setCapInput(event.target.value)} placeholder="12" required /></label>
        <button type="submit" className="button primary" disabled={action.busy}>Join trip</button>
        <p className="quiet">Up to <span className="mono">{validCap ? jny(cap) : jny(trip.quote)}</span> locked until <span className="mono">{clockTime(lock)}</span>. You may get no seat and a full refund.</p>
        {outcome && <p className="join-effect" aria-live="polite">If you join with <span className="mono">{jny(cap!)}</span>, <span className="mono">{outcome.seated.length}</span> would be seated{outcome.seated.length ? <> at up to <span className="mono">{jny(outcome.baseShare + (outcome.remainder ? 1n : 0n))}</span> each</> : ""}.</p>}
      </form> : canPledge ? <p>The waitlist is full.</p> : <>
        <p>{canClose ? "The deadline has passed. Any Testnet wallet can settle this trip." :
          <>Pledges are locked. Close is available at <span className="mono">{clockTime(closeAt)}</span>.</>}</p>
        {canClose && <button type="button" className="button primary" disabled={action.busy} onClick={() => void action.run(async (notice) => {
          const signer = await wallets.activeSigner(notice);
          await writeTrip(signer, "close", { trip_id: id }, "Closing trip", notice);
          await refresh();
        }, lock)}>Close trip</button>}
      </>}
      <ActionStatus action={action} />
    </section>}

    {closed && <Settlement snapshot={snapshot} />}
    <section className="pledges">
      <div className="section-title">
        <h2>{closed ? "Pledge settlement" : "Pledges"}</h2>
        <Link className="text-link" to={`/t/${id}/receipts`}>View receipts →</Link>
      </div>
      {rows.length ? <table className="pledge-table">
        <thead><tr>
          <th scope="col">Order</th><th scope="col">Rider</th><th scope="col">Cap</th>
          {closed && <><th scope="col">Charge</th><th scope="col">Refund</th></>}
          <th scope="col">Status</th>
        </tr></thead>
        <tbody>{rows.map((pledge) => {
          const allocation = projected.get(pledge.order);
          const seated = pledge.active && (closed ? pledge.seated : !!allocation?.seated);
          return <tr key={pledge.order}>
            <td className="mono">{pledge.order + 1}</td>
            <td><Copy value={pledge.rider} label={`Rider ${pledge.order + 1} address`} abbreviated /></td>
            <td className="mono amount">{jny(pledge.cap)}</td>
            {closed && <><td className="mono amount">{jny(pledge.charge)}</td><td className="mono amount">{jny(pledge.refund)}</td></>}
            <td><span className={seated ? "seated-text" : ""}>
              {!pledge.active ? "Withdrawn" : seated ? closed ? "Seated" : <>Seated at <span className="mono">{jny(allocation!.charge)}</span></> : closed ? "No seat" : "Waiting"}
            </span>
              {!closed && seated && pledge.cap > allocation!.charge &&
                <span className="row-note mono">{jny(pledge.cap - allocation!.charge)} back</span>}
              {closed && pledge.active && pledge.refund > 0n && <div className="claim-cell">
                {pledge.claimed && <span className="row-note">Claimed</span>}
                <button type="button" className="text-link" disabled={action.busy}
                  aria-label={`${pledge.claimed ? "Claim again" : "Claim refund"} for rider ${pledge.order + 1}`}
                  onClick={() => void action.run(async (notice) => {
                    const signer = await wallets.activeSigner(notice);
                    await writeTrip(signer, "claim", { trip_id: id, rider: pledge.rider }, "Claiming refund", notice);
                    await refresh();
                  }, lock)}>{pledge.claimed ? "Claim again" : "Claim refund"}</button>
              </div>}
            </td>
          </tr>;
        })}</tbody>
      </table> : <p className="quiet">No pledges yet.</p>}
      {nextPage < trip.next_order && rows.length < trip.next_order &&
        <button type="button" className="button secondary" disabled={historyAction.busy} onClick={() => void historyAction.run(async () => {
          const page = await getPledgePage(id, nextPage);
          setOldRows((old) => [...old, ...page]);
          setNextPage(nextPage + 16);
        })}>Show older pledges</button>}
      <ActionStatus action={historyAction} />
      {closed && <ActionStatus action={action} />}
    </section>
    <p className="rounding quiet">Everyone seated must be able to cover the rounded-up share. Some groups that could cover uneven shares won’t form. The difference is at most one base unit per rider.</p>
  </section>;
}

function Settlement({ snapshot }: { snapshot: TripSnapshot }) {
  const { trip, preview, pledges } = snapshot;
  const active = pledges.filter((pledge) => pledge.active);
  const pledged = active.reduce((total, pledge) => total + pledge.cap, 0n);
  const refunds = active.reduce((total, pledge) => total + pledge.refund, 0n);
  const claimed = active.reduce((total, pledge) => total + (pledge.claimed ? pledge.refund : 0n), 0n);
  const paid = trip.seated ? trip.quote : 0n;
  return <section className="settlement">
    <h2>{trip.seated ? <><span className="mono">{trip.seated}</span> seated at up to <span className="mono">{jny(preview.max_share_if_closed_now)}</span></> :
      "Not enough to fund the trip"}</h2>
    <p>{trip.seated ? <>Operator paid <span className="mono">{jny(paid)}</span>. Riders can claim <span className="mono">{jny(refunds)}</span> in refunds.</> :
      "Everyone can claim their full pledge."}</p>
    <Facts>
      <Fact label="Pledged">{jny(pledged)}</Fact>
      <Fact label="Paid to operator">{jny(paid)}</Fact>
      <Fact label="Refunds allocated">{jny(refunds)}</Fact>
      <Fact label="Refunds claimed">{jny(claimed)}</Fact>
    </Facts>
    <p className="quiet">{pledged === paid + refunds ? "Pledged = operator payment + refunds." : "Settlement balances are refreshing."} Anyone can trigger a refund. It goes to the rider’s address.</p>
  </section>;
}
