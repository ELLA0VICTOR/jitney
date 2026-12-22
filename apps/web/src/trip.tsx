import { preview, select } from "@jitney/core";
import type { Pledge } from "@jitney/bindings/jitney";
import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Button, Hint, Identicon, Toast, amount, useCopy } from "./components";
import { exampleUnfunded } from "./demo-trips";
import { clockTime, jny, short } from "./format";
import { Icon } from "./icon";
import { getPledgePage, type TripSnapshot } from "./network";
import { SeatBoxes } from "./seat-boxes";
import { TripAction } from "./trip-action";
import { eventSummary, useTripEvents } from "./trip-events";
import { ErrorLine, TimeRemaining, parseTripId, useAction, useTrip } from "./ui";
import { demoNames, useWallets } from "./wallets";

export function TripRoute() {
  const { id } = useParams();
  const { search } = useLocation();
  const tripId = parseTripId(id);
  if (tripId === undefined) return <section className="view on"><div className="head">
    <h1>Trip not found</h1><Button to="/app">Back to trips</Button>
  </div></section>;
  return <TripPage key={id} id={tripId} initialCap={new URLSearchParams(search).get("cap") ?? undefined} />;
}

function TripPage({ id, initialCap }: { id: bigint; initialCap?: string }) {
  const { snapshot, error, refresh, timestamp } = useTrip(id);
  const historyAction = useAction();
  const [historic, setHistoric] = useState<Pledge[]>([]);
  const [nextPage, setNextPage] = useState(0);
  const wallets = useWallets();
  const { feedback, copy } = useCopy();
  const active = snapshot?.pledges.filter((pledge) => pledge.active) ?? [];
  const revision = snapshot ? `${snapshot.trip.status.tag}/${snapshot.trip.next_order}/${active.length}/${active.filter((pledge) => pledge.claimed).length}` : undefined;
  const history = useTripEvents(snapshot?.trip.id, revision);
  const rows = useMemo(() => {
    const merged = new Map(historic.map((pledge) => [pledge.order, pledge]));
    for (const pledge of snapshot?.pledges ?? []) merged.set(pledge.order, pledge);
    return [...merged.values()].sort((first, second) => first.order - second.order);
  }, [historic, snapshot?.pledges]);

  if (!snapshot) return <section className="view on" aria-label="Trip">
    <div className="head"><h1>Trip {id.toString()}</h1></div>
    {error ? <ErrorLine error={error} retry={() => void refresh()} /> : <p className="meta" role="status">Reading Testnet…</p>}
  </section>;

  const { trip, ledger } = snapshot;
  const caps = active.map((pledge) => pledge.cap);
  const selection = select(trip.quote, caps, trip.capacity);
  const outlook = preview(trip.quote, caps, trip.capacity);
  const phase = trip.status.tag === "Closed" ? "settled" : ledger.timestamp < Number(trip.lock_time) ? "open" : "closing";
  const settled = phase === "settled";
  const charged = new Map(active.map((pledge, index) => [pledge.order, settled ? pledge.charge : selection.charges[index]]));
  const seated = settled ? active.filter((pledge) => pledge.seated) : selection.seated.map((index) => active[index]);
  const max = settled ? seated.reduce((value, pledge) => pledge.charge > value ? pledge.charge : value, 0n) : outlook.maxShareIfClosedNow;
  const total = caps.reduce((sum, cap) => sum + cap, 0n);
  const paid = seated.length ? trip.quote : 0n;
  const locked = settled ? active.reduce((sum, pledge) => sum + (pledge.claimed ? 0n : pledge.refund), 0n) : total;
  const waiting = active.length - seated.length;
  const mine = active.find((pledge) => pledge.rider === wallets.address);
  const isUnfundedDemo = settled && !trip.seated && trip.id.toString() === exampleUnfunded;
  const demoRefund = isUnfundedDemo && !mine
    ? active.find((pledge) => !pledge.claimed && pledge.refund > 0n)
    : undefined;
  const closeAt = Number(trip.deadline);
  const actionAvailable = !settled || !!demoRefund || (!!mine && mine.refund > 0n && !mine.claimed);
  const share = () => void copy(new URL(`/t/${id}`, location.origin).href, "Trip link copied");
  const names = new Map<string, string>(demoNames.map((name) => [wallets.demoAddress(name), name]));
  for (const pledge of rows) {
    if (!names.has(pledge.rider)) names.set(pledge.rider, `Rider ${pledge.order + 1}`);
  }
  const nameOf = (address: string) => names.get(address) ?? short(address);
  let insight;
  if (phase === "open") {
    insight = outlook.full ? "The waitlist is full. Pledges reopen if someone takes their money back."
      : seated.length === trip.capacity ? `All ${trip.capacity} seats are taken at ${jny(max)} each. New riders wait and get a full refund if no seat opens.`
        : outlook.unlockCap !== null ? <>One more rider who can pay <b>{jny(outlook.unlockCap)}</b> fills {outlook.unlockSeated} seats and drops the price to {amount(outlook.unlockCap)} for everyone.</>
          : "No single new pledge can add a seat right now. If no group forms, everyone gets their money back.";
  } else if (!seated.length) {
    insight = settled ? `No group could pay ${amount(trip.quote)} together, so every pledge comes back in full.`
      : "If it settled now, every pledge would come back in full.";
  } else {
    insight = settled ? `${jny(total)} was locked. ${amount(paid)} went to the driver and ${amount(total - paid)} comes back to riders.`
      : `If it settled now, ${seated.length} riders ride at ${jny(max)} each and ${jny(total - paid)} goes back.`;
  }

  return <section className="view on" aria-label="Trip">
    <div className="head">
      <div><h1>{trip.title || "Shared booking"}</h1>
        <p className="meta">{phase === "open" ? <>Open. Closes in <b><TimeRemaining deadline={trip.deadline} now={timestamp} /></b>, at {clockTime(closeAt)}.</>
          : phase === "closing" ? ledger.timestamp >= closeAt ? "Joining has closed. Anyone can settle it now." : `Joining has closed. Settlement opens at ${clockTime(closeAt)}.`
            : trip.seated ? `Settled. The driver was paid ${jny(trip.quote)}.` : "Not funded. Every pledge comes back in full."}</p>
      </div>
      <div className="head-a">
        <Button small tone="g" onClick={share}><Icon name="copy" />Copy link</Button>
        <Button small to={`/t/${id}/receipts`} tone={actionAvailable ? "g" : "y"}><Icon name="receipt" />Receipts</Button>
      </div>
    </div>
    {error && <ErrorLine error={error} retry={() => void refresh()} />}
    <div className="tgrid2">
      <div className="stack">
        <section className="card" aria-label="Trip status">
          <div className="track">{["Open for riders", "Joining closed", "Settled"].map((step, index) => {
            const current = phase === "open" ? 0 : phase === "closing" ? 1 : 2;
            return <div key={step} className={index < current ? "done" : index === current ? "now" : undefined}
              aria-current={index === current ? "step" : undefined}>{step}</div>;
          })}</div>
          <div className="price"><div>
            <small>{settled ? trip.seated ? "Each rider paid" : "Nobody paid" : "Each rider pays right now"}</small>
            <div className="big">{amount(max)}<span>JNY</span></div>
          </div><div className="filled"><small>Seats filled</small><b>{seated.length} of {trip.capacity}</b></div></div>
          <SeatBoxes count={trip.capacity} numbered filled={seated.map((pledge) => ({
            charge: charged.get(pledge.order) ?? 0n, name: nameOf(pledge.rider), you: pledge.rider === wallets.address,
          }))} />
          <div className="seats-k">
            <span>{settled ? `${active.length} riders pledged` : waiting ? `${waiting} ${waiting === 1 ? "rider" : "riders"} waiting for a seat` : "Nobody waiting"}</span>
            <span>{jny(trip.quote)} total</span>
          </div>
          <Hint className="note">{insight}</Hint>
        </section>
        <TripAction snapshot={snapshot} mine={mine} isUnfundedDemo={isUnfundedDemo} demoRefund={demoRefund} caps={caps} capStart={initialCap} phase={phase} events={history.events}
          refresh={refresh} selectedCharge={mine ? charged.get(mine.order) ?? 0n : 0n} share={share} timestamp={timestamp} />
      </div>
      <div className="stack">
        <section className="card" aria-label="Trip details"><h3><Icon name="list" />Trip details</h3>
          <div className="kv"><span>Total price</span><b>{jny(trip.quote)}</b></div>
          <div className="kv"><span>Seats</span><b>{trip.capacity}, waitlist up to {trip.max_pledges}</b></div>
          <div className="kv"><span>Closes</span><b>{settled ? "Closed" : clockTime(closeAt)}</b></div>
          <div className="kv"><span>Locked now</span><b>{jny(locked)}</b></div>
          <div className="kv"><span>Driver</span><button type="button" title={trip.operator} aria-label="Copy driver address"
            onClick={() => void copy(trip.operator, "Driver address copied")}>{short(trip.operator)}<Icon name="copy" /></button></div>
          <div className="kv"><span>Trip</span><button type="button" aria-label="Copy trip ID" onClick={() => void copy(id.toString(), "Trip ID copied")}>
            #{id.toString()}<Icon name="copy" />
          </button></div>
        </section>
        <section className="card" aria-label="Riders">
          <h3><Icon name="users" />Riders<span className="aside">{active.length} of {trip.max_pledges}</span></h3>
          {rows.map((pledge) => {
            const charge = charged.get(pledge.order) ?? 0n;
            const status = !pledge.active ? "Withdrew" : settled ? pledge.refund ? pledge.claimed ? "Claimed" : "To claim" : "Paid in full"
              : charge ? "Seated" : "Waiting";
            const money = settled && pledge.active && pledge.refund ? `+${amount(pledge.refund)}` : charge ? amount(charge) : "–";
            return <div className="rl" key={pledge.order}>
              <Identicon seed={pledge.rider} /><div className="who"><span title={pledge.rider}>{nameOf(pledge.rider)}</span>
                {pledge.rider === wallets.address && <span className="you">you</span>}<small>max {amount(pledge.cap)}</small></div>
              <div className="r"><b className={pledge.claimed ? "g" : undefined}>{money}</b>{status}
                {!settled && charge > 0n && pledge.cap > charge && <><br /><span className="g">{jny(pledge.cap - charge)} back if settled now</span></>}
              </div>
            </div>;
          })}
          {!rows.length && <p className="meta">Nobody has pledged yet.</p>}
          {nextPage < trip.next_order && rows.length < trip.next_order &&
            <Button tone="g" small disabled={historyAction.busy} onClick={() => void historyAction.run(async () => {
              const page = await getPledgePage(id, nextPage);
              setHistoric((previous) => [...previous, ...page]);
              setNextPage(nextPage + 16);
            })}>Show older pledges</Button>}
          {historyAction.error && <ErrorLine error={historyAction.error} retry={historyAction.retry} />}
        </section>
        <section className="card" aria-label="Activity">
          <h3><Icon name="activity" />Activity<Link className="aside link" to={`/t/${id}/receipts`}>All receipts</Link></h3>
          {history.events?.slice(-5).reverse().map((event) => {
            const [title, summary] = eventSummary(event, trip.quote, nameOf);
            const date = Date.parse(event.closedAt);
            return <div className={`ev${event.name === "closed" || event.name === "trip_created" ? " y" : ""}`} key={event.id}>
              <i /><div>{title}<small>{summary}{summary && Number.isFinite(date) ? " · " : ""}{Number.isFinite(date) ? clockTime(date / 1000) : `Ledger ${event.ledger}`}</small></div>
            </div>;
          })}
          {history.error ? <ErrorLine error={history.error} retry={() => void history.refresh()} />
            : !history.events?.length && <p className="meta">{history.loading ? "Reading events from Testnet…" : "No recent events in RPC history."}</p>}
        </section>
      </div>
    </div>
    <Toast>{feedback}</Toast>
  </section>;
}
