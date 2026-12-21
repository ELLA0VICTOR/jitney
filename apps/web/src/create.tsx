import { StrKey } from "@stellar/stellar-sdk";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clockTime, parseJny } from "./format";
import { ledgerNow, tokenId, writeTrip } from "./network";
import { ActionStatus, useAction } from "./ui";
import { useWallets } from "./wallets";

function localDateTime(milliseconds: number) {
  const date = new Date(milliseconds);
  const local = new Date(milliseconds - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function CreateTrip() {
  const wallets = useWallets();
  const navigate = useNavigate();
  const action = useAction();
  const [title, setTitle] = useState("");
  const [fare, setFare] = useState("60");
  const [capacity, setCapacity] = useState(5);
  const [operator, setOperator] = useState(() => wallets.demoAddress("Operator"));
  const [duration, setDuration] = useState(3);
  const [unit, setUnit] = useState(60);
  const [deadline, setDeadline] = useState(() => localDateTime(Date.now() + 5 * 60_000));
  const lockPreview = Math.floor(Date.now() / 1_000) + duration * unit;

  return <section className="page narrow">
    <Link className="text-link back" to="/">← Jitney</Link>
    <h1>Start a trip</h1>
    <p className="quiet">Post the operator’s fixed quote and open pledges.</p>
    <form className="fields" onSubmit={(event) => {
      event.preventDefault();
      void action.run(async (notice) => {
        const tripTitle = title.trim();
        const quote = parseJny(fare);
        const recipient = operator.trim();
        if (!tripTitle || new TextEncoder().encode(tripTitle).length > 48) {
          throw new Error("Enter a title of at most 48 bytes.");
        }
        if (!quote || quote < BigInt(capacity)) throw new Error("Enter a valid quote above zero.");
        if (!StrKey.isValidEd25519PublicKey(recipient) && !StrKey.isValidContract(recipient)) {
          throw new Error("Enter a valid Stellar operator address.");
        }
        const closeAt = new Date(deadline).getTime() / 1_000;
        const organizer = wallets.active === "Connected wallet"
          ? await wallets.activeSigner(notice) : await wallets.ensure("Organizer", notice);
        if (recipient === wallets.demoAddress("Operator")) await wallets.ensure("Operator");
        const { timestamp } = await ledgerNow();
        const lockAt = timestamp + duration * unit;
        if (!Number.isSafeInteger(closeAt) || !Number.isSafeInteger(lockAt) || duration < 1
          || closeAt < lockAt || closeAt - timestamp > 30 * 86_400) {
          throw new Error("Set trip close at or after the join lock and within 30 days.");
        }
        const id = await writeTrip(organizer, "create_trip", {
          organizer: organizer.address, operator: recipient, token: tokenId, quote, capacity,
          lock_time: BigInt(lockAt), deadline: BigInt(closeAt), title: tripTitle,
        }, "Creating trip", notice);
        if (wallets.active !== "Connected wallet") wallets.select("Organizer");
        navigate(`/t/${id}`);
      });
    }}>
      <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={48} required placeholder="Meetup shuttle" />
        <span className="quiet">48 bytes. No names, phone numbers or addresses.</span>
      </label>
      <div className="form-row">
        <label>Quote (JNY)<input inputMode="decimal" autoComplete="off" value={fare} onChange={(event) => setFare(event.target.value)} required /></label>
        <label>Seats<select value={capacity} onChange={(event) => setCapacity(Number(event.target.value))}>
          {[2, 3, 4, 5, 6, 7, 8].map((seats) => <option key={seats}>{seats}</option>)}
        </select></label>
      </div>
      <label>Operator address<input className="mono" value={operator} onChange={(event) => setOperator(event.target.value)} required /></label>
      <div className="form-row deadline-row">
        <div className="duration">
          <label>Join closes in<input type="number" min={1} max={720} value={duration}
            onChange={(event) => setDuration(Number(event.target.value))} required /></label>
          <label className="duration-unit"><span className="sr-only">Join window units</span>
            <select value={unit} onChange={(event) => setUnit(Number(event.target.value))}>
              <option value={60}>Minutes</option><option value={3_600}>Hours</option>
            </select>
          </label>
        </div>
        <label>Trip closes at<input type="datetime-local" value={deadline} required
          onChange={(event) => setDeadline(event.target.value)} /></label>
      </div>
      <p className="hint">Pledges lock until <span className="mono">{clockTime(lockPreview)}</span>. If nobody can afford the quote, everyone can take their pledge back in full.</p>
      <div className="actions">
        <button type="submit" className="button primary" disabled={action.busy}>Create trip</button>
        <span className="quiet">{wallets.active === "Connected wallet" ? "Connected Testnet wallet" : "Organizer demo wallet"}</span>
      </div>
      <ActionStatus action={action} />
    </form>
  </section>;
}
