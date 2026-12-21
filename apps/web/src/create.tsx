import { StrKey } from "@stellar/stellar-sdk";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, amount } from "./components";
import { clockTime, jny, parseJny } from "./format";
import { Icon } from "./icon";
import { unit } from "./landing-example";
import { FareLadder } from "./landing-how";
import { ledgerNow, tokenId, writeTrip } from "./network";
import { ActionStatus, AmountInput, Crumb, PageHead, useAction } from "./ui";
import { useWallets } from "./wallets";

const joinChoices = [[15, "15 min"], [60, "1 hour"], [180, "3 hours"], [1440, "1 day"]] as const;
const closeChoices = [[0, "Same time"], [15, "15 min later"], [60, "1 hour later"]] as const;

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
  const [seats, setSeats] = useState("5");
  const [operator, setOperator] = useState(() => wallets.demoAddress("Operator"));
  const [duration, setDuration] = useState(60);
  const [unitSeconds, setUnitSeconds] = useState(60);
  const [delay, setDelay] = useState(60);
  const [custom, setCustom] = useState(false);
  const [deadline, setDeadline] = useState(() => localDateTime(Date.now() + 5 * 60_000));
  const lockPreview = Math.floor(Date.now() / 1_000) + duration * unitSeconds;
  const closePreview = custom ? new Date(deadline).getTime() / 1000 : lockPreview + delay * 60;
  const capacity = Number(seats);
  const validSeats = Number.isInteger(capacity) && capacity >= 2 && capacity <= 8;
  const quote = parseJny(fare);
  const titleBytes = new TextEncoder().encode(title).length;
  const signerName = wallets.active === "Connected wallet" ? wallets.active : "Organizer";

  return <section className="view on" aria-label="Start a trip">
    <Crumb><span>New trip</span></Crumb>
    <PageHead title="Start a trip"><span>Signed by <b>{signerName}</b>{signerName === "Organizer" && ", your demo organizer wallet"}.</span></PageHead>
    <div className="form-grid">
      <form onSubmit={(event) => {
        event.preventDefault();
        void action.run(async (notice) => {
          const tripTitle = title.trim();
          const recipient = operator.trim();
          if (!tripTitle || new TextEncoder().encode(tripTitle).length > 48) throw new Error("Enter a title of at most 48 bytes.");
          if (!validSeats) throw new Error("Choose between two and eight seats.");
          if (!quote || quote < BigInt(capacity)) throw new Error("Enter a valid quote above zero.");
          if (!StrKey.isValidEd25519PublicKey(recipient) && !StrKey.isValidContract(recipient)) throw new Error("Enter a valid Stellar operator address.");
          const organizer = wallets.active === "Connected wallet"
            ? await wallets.activeSigner(notice) : await wallets.ensure("Organizer", notice);
          if (recipient === wallets.demoAddress("Operator")) await wallets.ensure("Operator");
          const { timestamp } = await ledgerNow();
          const lockAt = timestamp + duration * unitSeconds;
          const closeAt = custom ? new Date(deadline).getTime() / 1_000 : lockAt + delay * 60;
          if (!Number.isSafeInteger(closeAt) || !Number.isSafeInteger(lockAt) || duration < 1
            || closeAt < lockAt || closeAt - timestamp > 30 * 86_400) {
            throw new Error("Set trip close at or after the join lock and within 30 days.");
          }
          const id = await writeTrip(organizer, "create_trip", {
            organizer: organizer.address, operator: recipient, token: tokenId, quote, capacity,
            lock_time: BigInt(lockAt), deadline: BigInt(closeAt), title: tripTitle,
          }, `Create trip with ${signerName}`, notice);
          if (wallets.active !== "Connected wallet") wallets.select("Organizer");
          navigate(`/t/${id}`);
        });
      }}>
        <div className="field">
          <label htmlFor="f-title">Trip name <small>{titleBytes} / 48</small></label>
          <input className="inp" id="f-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={48}
            required autoComplete="off" placeholder="Meetup shuttle" />
          <div className="help">Stored on chain and public. No names, phone numbers or addresses.</div>
        </div>
        <div className="field">
          <label htmlFor="f-quote">Operator's quote <small>Fixed price for the whole trip</small></label>
          <div className="quote-input"><AmountInput id="f-quote" value={fare} label="Quote in JNY" onChange={setFare}
            stepLabels={["Lower quote", "Raise quote"]} suffix="JNY" required onStep={(direction) => {
              const next = (quote ?? 0n) + BigInt(direction) * unit;
              setFare(amount(next > 0n ? next : unit));
            }} /></div>
        </div>
        <div className="field">
          <label htmlFor="f-seats">Seats <small>2 to 8. Up to twice as many can pledge.</small></label>
          <div className="seats-row">
            <AmountInput id="f-seats" value={seats} label="Seats" onChange={setSeats} required stepLabels={["Fewer seats", "More seats"]}
              onStep={(direction) => setSeats(String(Math.max(2, Math.min(8, (validSeats ? capacity : 5) + direction))))} />
            <div className="mini" aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <i key={index} className={validSeats && index < capacity ? "on" : ""} />)}</div>
          </div>
        </div>
        <div className="field">
          <label htmlFor="f-op">Operator address <small>Receives the quote at close</small></label>
          <input className="inp addr" id="f-op" value={operator} onChange={(event) => setOperator(event.target.value)} required spellCheck={false} />
          <div className="help">Defaults to your demo Operator wallet. <button className="inline-button" type="button" onClick={() => setOperator(wallets.demoAddress("Operator"))}>Use demo operator</button></div>
        </div>
        <div className="field">
          <div className="lb">Joining closes in <small>at {clockTime(lockPreview)}</small></div>
          <div className="seg" role="group" aria-label="Joining closes in">
            {joinChoices.map(([minutes, label]) => <button key={minutes} type="button" aria-pressed={!custom && duration === minutes}
              onClick={() => { setCustom(false); setUnitSeconds(60); setDuration(minutes); }}>{label}</button>)}
          </div>
          <div className="help">Riders can withdraw freely until then.</div>
        </div>
        <div className="field">
          <div className="lb">Trip closes <small>{Number.isFinite(closePreview) ? `at ${clockTime(closePreview)}` : "Choose a time"}</small></div>
          <div className="seg three" role="group" aria-label="Trip closes">
            {closeChoices.map(([minutes, label]) => <button key={minutes} type="button" aria-pressed={!custom && delay === minutes}
              onClick={() => { setCustom(false); setDelay(minutes); }}>{label}</button>)}
          </div>
          <div className="help">After this, anyone can close the trip and settle it.</div>
          <button className="inline-button help" type="button" aria-expanded={custom} onClick={() => setCustom(!custom)}>Custom times</button>
          {custom && <div className="custom-times">
            <label>Join closes in<input className="inp" type="number" min={1} max={720} value={duration}
              onChange={(event) => setDuration(Number(event.target.value))} required /></label>
            <label>Join window units<select className="inp" value={unitSeconds} onChange={(event) => setUnitSeconds(Number(event.target.value))}>
              <option value={60}>Minutes</option><option value={3_600}>Hours</option>
            </select></label>
            <label>Trip closes at<input className="inp" type="datetime-local" value={deadline} required
              onChange={(event) => setDeadline(event.target.value)} /></label>
          </div>}
        </div>
        <p className="disc">Pledges lock until <b>{clockTime(lockPreview)}</b>. If nobody can afford the quote, everyone can take their pledge back in full.</p>
        <Button type="submit" className="create-submit" disabled={action.busy}>Create trip<Icon name="arrow" /></Button>
        <ActionStatus action={action} />
      </form>
      <aside className="ticket" aria-label="Trip preview">
        <div className="tk-top"><small>Trip preview</small><b>{title.trim() || "Meetup shuttle"}</b></div>
        <div className="tk-grid">
          <div className="tk-c"><small>Quote</small><b>{quote ? jny(quote) : "–"}</b></div>
          <div className="tk-c"><small>Seats</small><b>{validSeats ? seats : "–"}</b></div>
          <div className="tk-c"><small>Joining closes</small><b>{clockTime(lockPreview)}</b></div>
          <div className="tk-c"><small>Trip closes</small><b>{Number.isFinite(closePreview) ? clockTime(closePreview) : "–"}</b></div>
        </div>
        <FareLadder quote={quote ?? 0n} seats={validSeats ? capacity : 0} />
        <p className="tk-note">The contract seats the biggest group where everyone can pay an equal share. Shares round up by at most one unit.</p>
      </aside>
    </div>
  </section>;
}
