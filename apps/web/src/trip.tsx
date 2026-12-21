import { preview, select, type Selection } from "@jitney/core";
import type { Pledge } from "@jitney/bindings/jitney";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useBalance } from "./app-shell";
import { Button, Hint, Identicon, Odometer, Toast, amount, hintText, useCopy } from "./components";
import { clockTime, jny, parseJny, short } from "./format";
import { Icon } from "./icon";
import { unit } from "./landing-example";
import { getPledgePage, writeTrip, type TripSnapshot } from "./network";
import { SeatStage } from "./seat-stage";
import { Settlement } from "./settlement";
import { ActionStatus, AmountInput, Crumb, ErrorLine, PageHead, State, TimeRemaining, parseTripId, useAction, useTrip } from "./ui";
import { demoNames, useWallets } from "./wallets";

export function TripRoute() {
  const { id } = useParams();
  const { search } = useLocation();
  const tripId = parseTripId(id);
  if (tripId === undefined) return <section className="view on">
    <PageHead title="Trip not found" actions={<Button to="/app" tone="g" small>Back to trips</Button>} />
  </section>;
  return <TripPage key={id} id={tripId} initialCap={new URLSearchParams(search).get("cap") ?? undefined} />;
}

export function RiderIdentity({ pledge }: { pledge: Pledge }) {
  const wallets = useWallets();
  const { copy, feedback } = useCopy();
  const name = demoNames.find((demo) => wallets.demoAddress(demo) === pledge.rider);
  return <div className="who">
    <Identicon seed={pledge.rider} />
    <div>
      <span>{name ?? `Rider ${pledge.order + 1}`}</span>
      {pledge.rider === wallets.address && <span className="you">you</span>}
      <button type="button" className="rider-address" title={pledge.rider}
        aria-label={`Copy Rider ${pledge.order + 1} address`} onClick={() => void copy(pledge.rider, "Rider address copied")}>
        <small>{short(pledge.rider)}</small>
      </button>
    </div>
    <Toast>{feedback}</Toast>
  </div>;
}

function TripPage({ id, initialCap }: { id: bigint; initialCap?: string }) {
  const { snapshot, error, refresh, timestamp } = useTrip(id);
  const historyAction = useAction();
  const [oldRows, setOldRows] = useState<Pledge[]>([]);
  const [nextPage, setNextPage] = useState(0);
  const rows = useMemo(() => {
    const merged = new Map(oldRows.map((pledge) => [pledge.order, pledge]));
    for (const pledge of snapshot?.pledges ?? []) merged.set(pledge.order, pledge);
    return [...merged.values()].sort((a, b) => a.order - b.order);
  }, [oldRows, snapshot?.pledges]);

  if (!snapshot) return <section className="view on">
    <Crumb><span>Trip {id.toString()}</span></Crumb>
    <PageHead title={`Trip ${id}`} />
    {error ? <ErrorLine error={error} retry={() => void refresh()} /> : <p className="note" role="status">Reading Testnet…</p>}
  </section>;

  const { trip } = snapshot;
  const older = <>
    {nextPage < trip.next_order && rows.length < trip.next_order &&
      <Button tone="g" small disabled={historyAction.busy} onClick={() => void historyAction.run(async () => {
        const page = await getPledgePage(id, nextPage);
        setOldRows((old) => [...old, ...page]);
        setNextPage(nextPage + 16);
      })}>Show older pledges</Button>}
    <ActionStatus action={historyAction} />
  </>;

  return <section className="view on" aria-label={trip.status.tag === "Closed" ? "Settled trip" : "Live trip"}>
    <Crumb><span>Trip {id.toString()}</span></Crumb>
    {error && <ErrorLine error={error} retry={() => void refresh()} />}
    {trip.status.tag === "Closed" ? <Settlement snapshot={snapshot} rows={rows} refresh={refresh} older={older} />
      : <LiveTrip snapshot={snapshot} rows={rows} initialCap={initialCap} refresh={refresh} timestamp={timestamp} older={older} />}
  </section>;
}

function JoinEffect({ cap, caps, snapshot, prior }: { cap: bigint; caps: bigint[]; snapshot: TripSnapshot; prior: Selection }) {
  const { trip } = snapshot;
  const next = select(trip.quote, [...caps, cap], trip.capacity);
  const summary = preview(trip.quote, [...caps, cap], trip.capacity);
  const seated = next.seated.includes(caps.length);
  const charge = next.charges[caps.length];
  const refund = cap - charge;
  const savings = prior.seated.flatMap((index) => next.seated.includes(index) && prior.charges[index] > next.charges[index]
    ? [prior.charges[index] - next.charges[index]] : []);
  const identicalSavings = savings.length === prior.seated.length && savings.every((value) => value === savings[0]);

  return <div className="eff" aria-live="polite"><small>If you join with {amount(cap)}</small><ul>
    {seated ? <>
      <li><Icon name="check" /><span>{next.seated.length} of {trip.capacity} seated, everyone pays {amount(next.baseShare)}
        {next.remainder > 0 && <> or {amount(summary.maxShareIfClosedNow)}</>}</span></li>
      {savings.length > 0 && <li><Icon name="check" /><span>{identicalSavings
        ? `Riders already seated each pay ${amount(savings[0])} less`
        : "Some riders already seated pay less"}</span></li>}
      <li><Icon name="check" /><span>{refund ? `You get ${amount(refund)} back of your ${amount(cap)}` : `Your whole ${amount(cap)} pays your seat`}</span></li>
    </> : <>
      <li className="w"><Icon name="clock" /><span>You'd wait. {summary.seatedIfClosedNow} stay seated at {summary.seatedIfClosedNow ? amount(summary.maxShareIfClosedNow) : "–"}.</span></li>
      <li className="w"><Icon name="clock" /><span>If no seat opens, you get all {amount(cap)} back.</span></li>
    </>}
  </ul></div>;
}

function LiveTrip({ snapshot, refresh, timestamp, initialCap, rows, older }: {
  snapshot: TripSnapshot; refresh: () => Promise<void>; timestamp: number; initialCap?: string; rows: Pledge[]; older: React.ReactNode;
}) {
  const { trip, pledges, preview: onChain, ledger } = snapshot;
  const [capInput, setCapInput] = useState(() => initialCap ?? amount(onChain.unlock_cap ?? (trip.quote / BigInt(trip.capacity))));
  const [fresh, setFresh] = useState<number>();
  const previousPledge = useRef(-1);
  const wallets = useWallets();
  const action = useAction();
  const { feedback, copy } = useCopy();
  const balance = useBalance(wallets.address, action.busy);
  const id = trip.id;
  const lock = Number(trip.lock_time);
  const closeAt = Number(trip.deadline);
  const active = pledges.filter((pledge) => pledge.active);
  const caps = active.map((pledge) => pledge.cap);
  const selection = select(trip.quote, caps, trip.capacity);
  const projected = new Map(active.map((pledge, index) => [
    pledge.order, { seated: selection.seated.includes(index), charge: selection.charges[index] },
  ]));
  const locked = caps.reduce((total, cap) => total + cap, 0n);
  const mine = active.find((pledge) => pledge.rider === wallets.address);
  const canPledge = ledger.timestamp < lock;
  const canClose = ledger.timestamp >= closeAt;
  const cap = parseJny(capInput);
  const validCap = cap !== null && cap <= trip.quote;
  const canJoin = canPledge && !mine && !onChain.full;
  const lockLabel = validCap ? `Lock ${jny(cap)}` : "Lock JNY";

  const lastPledge = active.at(-1)?.order ?? -1;
  useEffect(() => {
    if (previousPledge.current >= 0 && lastPledge > previousPledge.current) setFresh(lastPledge);
    previousPledge.current = lastPledge;
  }, [lastPledge]);

  function join() {
    void action.run(async (notice) => {
      if (!validCap) throw new Error("Enter a cap above zero and no larger than the quote.");
      const rider = await wallets.activeSigner(notice);
      await writeTrip(rider, "join", { trip_id: id, rider: rider.address, cap }, `Join with ${wallets.active}`, notice);
      await refresh();
    }, lock);
  }

  function withdraw() {
    void action.run(async (notice) => {
      const rider = await wallets.activeSigner(notice);
      await writeTrip(rider, "withdraw", { trip_id: id, rider: rider.address }, "Withdraw pledge", notice);
      await refresh();
    }, lock);
  }

  function close() {
    void action.run(async (notice) => {
      const signer = await wallets.activeSigner(notice);
      await writeTrip(signer, "close", { trip_id: id }, "Close trip", notice);
      await refresh();
    }, lock);
  }

  return <>
    <PageHead title={trip.title || "Shared booking"} actions={<>
      <Button tone="g" small onClick={() => void copy(new URL(`/t/${id}`, location.origin).href, "Trip link copied")}><Icon name="copy" />Copy link</Button>
      <Button to={`/t/${id}/receipts`} tone="g" small>Receipts</Button>
    </>}>
      <State>Open</State><span>{canPledge ? <>Joining closes in <b><TimeRemaining deadline={trip.lock_time} now={timestamp} /></b></> : "Joining closed"}</span>
      <span>Quote <b>{jny(trip.quote)}</b></span>
    </PageHead>
    <div className="grid">
      <div>
        <div className="strip">
          <div className="cell"><small>Per seat if it closed now</small><div className="big"><Odometer value={onChain.seated_if_closed_now ? amount(onChain.max_share_if_closed_now) : null} /><span className="unit">JNY</span></div></div>
          <div className="cell"><small>Seated</small><b>{onChain.seated_if_closed_now} / {trip.capacity}</b></div>
          <div className="cell"><small>Pledges</small><b>{onChain.active_pledges} / {trip.max_pledges}</b></div>
          <div className="cell"><small>Locked</small><b>{amount(locked)}</b></div>
        </div>
        <div className="sbox"><SeatStage quote={trip.quote} capacity={trip.capacity} riders={pledges.map((pledge) => ({
          cap: pledge.cap, present: pledge.active, isMe: pledge.rider === wallets.address, id: pledge.order,
        }))} /></div>
        <Hint>{hintText(trip.quote, caps, trip.capacity)}</Hint>
        <div className="sec-t"><h2>Pledges</h2><span>In join order. Seats go to the earliest riders who can pay the share.</span></div>
        <table className="tbl"><thead><tr><th>#</th><th>Rider</th><th className="r">Max</th><th className="r">Right now</th></tr></thead>
          <tbody>{rows.map((pledge) => {
            const allocation = projected.get(pledge.order);
            return <tr className={fresh === pledge.order ? "fresh" : ""} key={pledge.order}>
              <td className="num">{pledge.order + 1}</td><td><RiderIdentity pledge={pledge} /></td>
              <td className="r num">{amount(pledge.cap)}</td><td className="r">
                <span className={allocation?.seated ? "st-seat" : "st-wait"}>{!pledge.active ? "Withdrawn" : allocation?.seated
                  ? `Seated at ${amount(allocation.charge)}` : "Waiting"}</span>
                {allocation?.seated && pledge.cap > allocation.charge && <small className="refund-preview g">{jny(pledge.cap - allocation.charge)} back</small>}
              </td>
            </tr>;
          })}</tbody>
        </table>
        {!rows.length && <p className="note">No pledges yet.</p>}
        {older}
      </div>
      <aside className="side">
        <div className="card">
          {mine ? <div className="joined on">
            <h3>You're in</h3>
            <p>{projected.get(mine.order)?.seated
              ? <>Seated at <b>{jny(projected.get(mine.order)!.charge)}</b> if it closed now. {canPledge && `You can withdraw until ${clockTime(lock)}.`}</>
              : <>Waiting with <b>{jny(mine.cap)}</b> locked. If no seat opens you get it all back.</>}</p>
            <Button wide tone="g" disabled={action.busy || !canPledge} onClick={withdraw}>Withdraw my pledge</Button>
          </div> : canJoin ? <form id="join-form" onSubmit={(event) => { event.preventDefault(); join(); }}>
            <h3>Join as {wallets.active}</h3>
            <p className="lead">Lock the most you'd pay for one seat.</p>
            <AmountInput id="j-cap" value={capInput} label="Your max in JNY" suffix="JNY" required onChange={setCapInput}
              stepLabels={["Lower max", "Raise max"]} onStep={(direction) => {
                const next = (cap ?? 0n) + BigInt(direction) * unit;
                const minimum = trip.quote < unit ? trip.quote : unit;
                setCapInput(amount(next < minimum ? minimum : next > trip.quote ? trip.quote : next));
              }} />
            <div className="bal"><span>{wallets.active === "Connected wallet" ? "Wallet balance" : "Demo balance"}</span>
              <b>{balance === undefined ? "–" : jny(balance)}</b></div>
            {validCap && <JoinEffect cap={cap} caps={caps} snapshot={snapshot} prior={selection} />}
            <p className="disc">Up to <b>{jny(validCap ? cap : trip.quote)}</b> locked until <b>{clockTime(lock)}</b>. You may get no seat and a full refund.</p>
            <Button wide type="submit" disabled={action.busy || !validCap}>{lockLabel}</Button>
          </form> : <>
            <h3>{canPledge ? "Waitlist full" : "Joining closed"}</h3>
            <p className="lead">{canPledge ? "You can join if someone withdraws." : "Pledges are locked until settlement."}</p>
          </>}
          <ActionStatus action={action} />
        </div>
        <div className="card">
          <div className="timers">
            <div><small>Joining closes</small><b><TimeRemaining deadline={trip.lock_time} now={timestamp} /></b><span>at {clockTime(lock)}</span></div>
            <div><small>Trip closes</small><b><TimeRemaining deadline={trip.deadline} now={timestamp} /></b><span>at {clockTime(closeAt)}</span></div>
          </div>
          <Button tone="g" wide className="close-button" disabled={!canClose || action.busy} onClick={close}>Close trip</Button>
          <p className="close-note">Anyone can close it once the trip closes. Closing pays the operator and opens claims.</p>
        </div>
      </aside>
    </div>
    {canJoin && <div className="mbar"><div>Your max<b>{validCap ? jny(cap) : "–"}</b></div>
      <Button type="submit" form="join-form" disabled={action.busy || !validCap}>{lockLabel}</Button>
    </div>}
    <Toast>{feedback}</Toast>
  </>;
}
