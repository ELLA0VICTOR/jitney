import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAppData } from "./app-data";
import { Button, amount } from "./components";
import { countdown } from "./format";
import { Icon, type IconName } from "./icon";
import { getTrip, ledgerNow, tokenId, writeTrip, type TripSnapshot } from "./network";
import { RefundDemo } from "./refund-demo";
import { ErrorLine, useAction } from "./ui";
import { useWallets, type DemoName } from "./wallets";

const replayRiders = ["Rider 1", "Rider 2", "Rider 3", "Rider 4", "Rider 5"] satisfies DemoName[];
const replayCaps = [200_000_000n, 200_000_000n, 200_000_000n, 120_000_000n];
const replayWindow = 120;
const filters = ["All", "Open", "Finished"] as const;
type Filter = typeof filters[number];

function Stat({ label, icon, value, jny }: { label: string; icon: IconName; value: string | number; jny?: boolean }) {
  return <div className="stat"><small><Icon name={icon} />{label}</small><b>{value}{jny && <span>JNY</span>}</b></div>;
}

function TripCard({ snapshot }: { snapshot: TripSnapshot }) {
  const { trip, preview, ledger } = snapshot;
  const closed = trip.status.tag === "Closed";
  const count = closed ? trip.seated : preview.seated_if_closed_now;
  const phase = closed ? trip.seated ? "Settled" : "Not funded"
    : ledger.timestamp >= Number(trip.deadline) ? "Ready to settle"
      : ledger.timestamp >= Number(trip.lock_time) ? "Joining closed" : "Open";
  const tone = closed ? trip.seated ? "done" : "off" : phase === "Open" ? "" : "go";

  return <Link className="tcard" to={`/t/${trip.id}`}>
    <div className="tt">
      <div><b>{trip.title || "Shared booking"}</b><small>{amount(trip.quote)} JNY total{!closed && phase !== "Ready to settle"
        ? `, closes in ${countdown(Number(trip.deadline) - ledger.timestamp)}` : ""}</small></div>
      <span className={`state ${tone}`}><i />{phase}</span>
    </div>
    <div className="mini" style={{ "--n": trip.capacity } as CSSProperties} aria-hidden="true">
      {Array.from({ length: trip.capacity }, (_, index) => <i className={index < count ? "on" : undefined} key={index} />)}
    </div>
    <div className="tfoot"><span>{count} of {trip.capacity} seats</span>
      <span>{count ? <><b>{amount(preview.max_share_if_closed_now)}</b> JNY each</> : closed ? "Full refunds" : "Waiting for riders"}</span>
    </div>
  </Link>;
}

export function Home() {
  const wallets = useWallets();
  const data = useAppData();
  const navigate = useNavigate();
  const { search, key } = useLocation();
  const action = useAction();
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const progress = useRef<bigint>(undefined);
  const started = useRef("");
  const replayRef = useRef<() => void>(undefined);

  function replay() {
    void action.run(async (notice) => {
      setMessage("Funding demo wallets with Testnet XLM for fees and demo JNY for pledges…");
      const fundingNotice: typeof notice = (hash, label, status) => {
        if (label.startsWith("The Testnet fee service")) setMessage(label);
        notice(hash, label, status);
      };
      const operator = wallets.demoAddress("Operator");
      const funding = await Promise.allSettled([
        wallets.ensure("Organizer", fundingNotice),
        wallets.ensure("Operator", fundingNotice),
        ...replayRiders.map((name) => wallets.ensure(name, fundingNotice)),
      ]);
      const [organizer, , ...riders] = funding.map((result) => {
        if (result.status === "rejected") throw result.reason;
        return result.value;
      });
      setMessage("Opening your trip on Stellar Testnet…");
      const { timestamp: now } = await ledgerNow();
      if (!progress.current) {
        progress.current = BigInt(await writeTrip(organizer, "create_trip", {
          organizer: organizer.address, operator, token: tokenId, quote: 600_000_000n, capacity: 5,
          lock_time: BigInt(now + replayWindow), deadline: BigInt(now + replayWindow), title: "The fifth rider",
        }, "Creating trip", notice));
        data.remember(progress.current, "created");
      }
      const trip_id = progress.current;
      const { trip, pledges } = await getTrip(trip_id);
      if (now >= Number(trip.lock_time)) {
        progress.current = undefined;
        throw new Error("This replay’s join window ended. Retry to start a fresh trip.");
      }
      for (const [index, cap] of replayCaps.entries()) {
        const rider = riders[index];
        if (pledges.some((pledge) => pledge.active && pledge.rider === rider.address)) continue;
        setMessage(`Adding demo pledge ${index + 1} of ${replayCaps.length}…`);
        await writeTrip(rider, "join", { trip_id, rider: rider.address, cap }, `Locking for Rider ${index + 1}`, notice);
      }
      progress.current = undefined;
      wallets.select("Rider 5");
      data.refresh();
      navigate(`/t/${trip_id}?cap=12`, { replace: true });
    });
  }
  replayRef.current = replay;

  useEffect(() => {
    if (new URLSearchParams(search).get("replay") !== "1" || started.current === key) return;
    started.current = key;
    // The landing link is a one-time request. A reload during setup must not
    // create another trip with the same wallets.
    navigate("/app", { replace: true });
    replayRef.current?.();
  }, [search, key, navigate]);

  const open = data.trips.filter(({ trip }) => trip.status.tag === "Open");
  const finished = data.trips.filter(({ trip }) => trip.status.tag === "Closed");
  const counts = { All: data.trips.length, Open: open.length, Finished: finished.length };
  const cards = filter === "Open" ? open : filter === "Finished" ? finished : data.trips;
  const stat = (value: bigint) => data.totalsReady ? amount(value) : "–";

  return <section className="view on" aria-label="Trips">
    <div className="head">
      <div><h1>Trips</h1><p className="meta">Join one, or start your own and share the link.</p></div>
      <div className="head-a"><Button to="/new"><Icon name="plus" />Start a trip</Button></div>
    </div>
    {action.busy && <p className="note" role="status">{message}</p>}
    {action.error && <ErrorLine error={action.error} retry={action.retry} />}
    <div className="stats">
      <Stat label="Your balance" icon="wallet" value={data.balance === undefined ? "–" : amount(data.balance)} jny />
      <Stat label="Locked in trips" icon="lock" value={stat(data.locked)} jny />
      <Stat label="Ready to claim" icon="back" value={stat(data.ready)} jny />
      <Stat label="Open trips" icon="activity" value={data.loading ? "–" : open.length} />
    </div>
    <div className="tabs" role="tablist" aria-label="Trip status">
      {filters.map((value) => <button type="button" key={value} role="tab" id={`filter-${value}`} aria-controls="travel-board"
        aria-selected={filter === value} onClick={() => setFilter(value)}>{value}<span>{counts[value]}</span></button>)}
    </div>
    <div className="tgrid" id="travel-board" role="tabpanel" aria-labelledby={`filter-${filter}`}>
      {filter !== "Finished" && <article className="tcard try">
        <div className="tt"><div><b>Try the fifth rider</b><small>Takes about a minute</small></div></div>
        <p>We set up a trip where four riders have joined. You join as the fifth and watch the price drop.</p>
        <button className="btn btn-sm" type="button" onClick={replay} disabled={action.busy}>
          {action.busy ? "Setting up..." : "Try it"}<Icon name="arrow" size={15} />
        </button>
      </article>}
      {filter !== "Finished" && <article className="tcard try">
        <div className="tt"><div><b>Try a full refund</b><small>Your own Testnet trip</small></div></div>
        <RefundDemo />
      </article>}
      {cards.map((snapshot) => <TripCard key={snapshot.trip.id.toString()} snapshot={snapshot} />)}
    </div>
    {data.loading ? <p className="meta" role="status">Reading trips from Testnet…</p>
      : !!data.unavailable && <ErrorLine error="Some trips could not be loaded from Testnet." retry={data.refresh} />}
    {!data.loading && filter === "Finished" && !cards.length && <p className="meta">No finished trips yet.</p>}
  </section>;
}
