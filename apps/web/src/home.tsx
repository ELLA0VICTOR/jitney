import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button, TxSteps, amount } from "./components";
import { seedOpen, seedSettled, exampleUnfunded } from "./demo-trips";
import { Icon } from "./icon";
import { getTrip, ledgerNow, tokenId, writeTrip } from "./network";
import { ErrorLine, PageHead, State, parseTripId, useAction, useTrip } from "./ui";
import { useWallets, type DemoName } from "./wallets";

const replayRiders = ["Rider 1", "Rider 2", "Rider 3", "Rider 4", "Rider 5"] satisfies DemoName[];
const replayCaps = [200_000_000n, 200_000_000n, 200_000_000n, 120_000_000n];
const createLabel = "Create trip, quote 60, 5 seats";
const joinLabels = replayCaps.map((cap, index) => `Rider ${index + 1} locks ${amount(cap)}`);
const seeded = [seedOpen, seedSettled, exampleUnfunded].filter((id) => id !== undefined);

function SeededTrip({ id }: { id: string }) {
  const { snapshot, error, refresh } = useTrip(parseTripId(id));
  if (!snapshot) return <tr><td colSpan={4}>{error
    ? <ErrorLine error={error} retry={() => void refresh()} />
    : <span role="status">Reading trip #{id} from Testnet…</span>}</td></tr>;

  const { trip, preview } = snapshot;
  const closed = trip.status.tag === "Closed";
  return <tr>
    <td><Link className="trip-link" to={`/t/${id}`}><b>{trip.title || "Shared booking"}</b><small>Trip {id}, quote {amount(trip.quote)}</small></Link></td>
    <td className="r num">{closed ? trip.seated : preview.seated_if_closed_now} / {trip.capacity}</td>
    <td className="r num hide-s">{preview.seated_if_closed_now ? amount(preview.max_share_if_closed_now) : "–"}</td>
    <td className="r"><State tone={closed ? trip.seated ? "done" : "no" : "open"}>{closed ? trip.seated ? "Settled" : "Not funded" : "Open"}</State></td>
  </tr>;
}

export function Home() {
  const wallets = useWallets();
  const navigate = useNavigate();
  const { search, key } = useLocation();
  const action = useAction();
  const progress = useRef<bigint>(undefined);
  const started = useRef("");
  const replayRef = useRef<() => void>(undefined);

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
        }, createLabel, notice));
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
        await writeTrip(rider, "join", { trip_id, rider: rider.address, cap }, joinLabels[index], notice);
      }
      progress.current = undefined;
      wallets.select("Rider 5");
      navigate(`/t/${trip_id}?cap=12`, { replace: true });
    });
  }
  replayRef.current = replay;

  useEffect(() => {
    if (new URLSearchParams(search).get("replay") !== "1" || started.current === key) return;
    started.current = key;
    replayRef.current?.();
  }, [search, key]);

  const steps = [createLabel, ...joinLabels].map((label) => action.steps.find((step) => step.label === label) ?? { label, phase: "ready" as const });
  const preparing = action.busy && action.steps.length === 1 && action.steps[0].label === "Preparing demo wallets";
  return <section className="view on" aria-label="Trips">
    <PageHead title="Trips" actions={<Button to="/new" small>Start a trip<Icon name="arrow" /></Button>}>
      <span>{wallets.active === "Connected wallet" ? "Connected wallet on Stellar Testnet." : "Signed in with demo wallets made in this browser."}</span>
    </PageHead>
    <div className="replay">
      <div>
        <h2>Replay the fifth rider</h2>
        <p>Makes a fresh trip with your demo wallets, locks 20, 20, 20 and 12 from Riders 1 to 4, then hands you Rider 5 with 12 ready to lock. Every step is a real Testnet transaction.</p>
        <Button onClick={replay} disabled={action.busy}>{preparing ? "Preparing demo wallets…" : action.busy ? "Replaying the fifth rider…" : "Replay the fifth rider"}<Icon name="arrow" /></Button>
        {action.error && <ErrorLine error={action.error} retry={action.retry} />}
      </div>
      <TxSteps steps={steps} busy={action.busy} />
    </div>
    <div className="sec-t"><h2>Live on Testnet</h2><span>Demo trips from the deployed contract.</span></div>
    <table className="tbl trips"><thead><tr><th>Trip</th><th className="r">Seated</th><th className="r hide-s">Per seat</th><th className="r">State</th></tr></thead>
      <tbody>{seeded.map((id) => <SeededTrip key={id} id={id} />)}</tbody>
    </table>
  </section>;
}
