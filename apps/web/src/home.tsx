import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { jny } from "./format";
import { deployment, getTrip, ledgerNow, tokenId, writeTrip } from "./network";
import { ActionStatus, ErrorLine, Fact, Facts, SeatPlan, TimeRemaining, UnlockHint, parseTripId, useAction, useTrip } from "./ui";
import { useWallets, type DemoName } from "./wallets";

const replayRiders = ["Rider 1", "Rider 2", "Rider 3", "Rider 4", "Rider 5"] satisfies DemoName[];
const replayCaps = [200_000_000n, 200_000_000n, 200_000_000n, 120_000_000n];

export function Home() {
  const wallets = useWallets();
  const navigate = useNavigate();
  const action = useAction();
  const progress = useRef<bigint>(undefined);
  const id = parseTripId(deployment.seeded?.open);
  const { snapshot, error, refresh, timestamp } = useTrip(id);

  function replay() {
    void action.run(async (notice) => {
      notice(null, "Preparing demo wallets");
      const operator = wallets.demoAddress("Operator");
      const [organizer, ...riders] = await Promise.all([
        wallets.ensure("Organizer"), ...replayRiders.map((name) => wallets.ensure(name)),
      ]);
      const [{ timestamp: now }] = await Promise.all([ledgerNow(), wallets.ensure("Operator")]);
      if (!progress.current) {
        progress.current = BigInt(await writeTrip(organizer, "create_trip", {
          organizer: organizer.address, operator, token: tokenId, quote: 600_000_000n, capacity: 5,
          lock_time: BigInt(now + 180), deadline: BigInt(now + 240), title: "The fifth rider",
        }, "Creating a fresh trip", notice));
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
        await writeTrip(rider, "join", { trip_id, rider: rider.address, cap },
          `Pledging as Rider ${index + 1} of 4`, notice);
      }
      progress.current = undefined;
      wallets.select("Rider 5");
      navigate(`/t/${trip_id}?cap=12`);
    });
  }

  return <>
    <section className="hero">
      <div className="hero-story">
        <h1>Share the fare.</h1>
        <p>Everyone sets a maximum. Jitney seats the biggest group that can split the quote. Riders claim the difference.</p>
        <div className="actions">
          <button className="button primary" type="button" onClick={replay} disabled={action.busy}>
            {action.busy ? "Preparing replay…" : "Replay the fifth rider"}
          </button>
          <Link to="/new" className="button secondary">Start a trip</Link>
        </div>
        <ActionStatus action={action} />
      </div>
      <div className="hero-trip">
        <div className="trip-card-top"><span>Live demo trip</span>
          {snapshot && <span className="mono">#{snapshot.trip.id.toString()}</span>}
        </div>
        {snapshot ? <>
          <div className="card-title">
            <h2>{snapshot.trip.title}</h2>
            <Link className="text-link" to={`/t/${snapshot.trip.id}`}>Open trip →</Link>
          </div>
          <SeatPlan capacity={snapshot.trip.capacity} seated={snapshot.preview.seated_if_closed_now}
            waiting={snapshot.preview.active_pledges - snapshot.preview.seated_if_closed_now} />
          <Facts>
            <Fact label="Seats filled">{snapshot.preview.seated_if_closed_now} / {snapshot.trip.capacity}</Fact>
            <Fact label="Per seat right now">{snapshot.preview.seated_if_closed_now ? jny(snapshot.preview.max_share_if_closed_now) : "Pending"}</Fact>
            <Fact label="Join closes in"><TimeRemaining deadline={snapshot.trip.lock_time} now={timestamp} /></Fact>
          </Facts>
          <UnlockHint snapshot={snapshot} />
        </> : error ? <ErrorLine error={error} retry={() => void refresh()} /> :
          <p className="quiet">{id ? "Reading the trip from Testnet…" : "Replay to open a fresh Testnet trip."}</p>}
      </div>
    </section>
    <section className="how">
      <div className="section-title">
        <h2>How it works</h2>
        {deployment.seeded?.settled && <Link className="text-link" to={`/t/${deployment.seeded.settled}`}>View a settled trip →</Link>}
      </div>
      <ol>
        <li><span className="mono">01</span> An organizer posts the operator’s fixed quote.</li>
        <li><span className="mono">02</span> Riders lock the most they’re willing to pay.</li>
        <li><span className="mono">03</span> At the deadline, anyone can close the trip.</li>
        <li><span className="mono">04</span> The operator gets paid if the trip funds. Riders claim the remainder.</li>
      </ol>
    </section>
  </>;
}
