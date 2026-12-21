import { StrKey } from "@stellar/stellar-sdk";
import { ceilShare } from "@jitney/core";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppData } from "./app-data";
import { Button, Hint, amount } from "./components";
import { clockTime, jny, parseJny } from "./format";
import { Icon } from "./icon";
import { unit } from "./landing-example";
import { ledgerNow, tokenId, writeTrip } from "./network";
import { SeatBoxes } from "./seat-boxes";
import { AmountInput, ErrorLine, useAction } from "./ui";
import { useWallets } from "./wallets";

const closeChoices = [[15, "15 min"], [60, "1 hour"], [180, "3 hours"], [1440, "1 day"]] as const;
const lockChoices = [[0, "At close"], [10, "10 min early"], [30, "30 min early"]] as const;

export function CreateTrip() {
  const wallets = useWallets();
  const data = useAppData();
  const navigate = useNavigate();
  const action = useAction();
  const [title, setTitle] = useState("");
  const [fare, setFare] = useState("60");
  const [seats, setSeats] = useState("5");
  const [driver, setDriver] = useState(() => wallets.demoAddress("Operator"));
  const [duration, setDuration] = useState<number>(60);
  const [earlyLock, setEarlyLock] = useState<number>(0);
  const closePreview = Math.floor(Date.now() / 1_000) + duration * 60;
  const capacity = Number(seats);
  const validSeats = Number.isInteger(capacity) && capacity >= 2 && capacity <= 8;
  const quote = parseJny(fare);
  const titleBytes = new TextEncoder().encode(title).length;
  const phase = action.steps.at(-1)?.phase;
  const submitLabel = !action.busy ? "Create trip" : phase === "signing" ? "Confirm in your wallet..." : "Creating trip...";

  return <section className="view on" aria-label="Start a trip">
    <div className="head"><div><h1>Start a trip</h1><p className="meta">Set the total price and the seats. Riders do the rest.</p></div></div>
    <div className="ngrid">
      <form className="card form" onSubmit={(event) => {
        event.preventDefault();
        void action.run(async (notice) => {
          const tripTitle = title.trim();
          const recipient = driver.trim();
          if (!tripTitle || new TextEncoder().encode(tripTitle).length > 48) throw new Error("Enter a trip name of at most 48 bytes.");
          if (!validSeats) throw new Error("Choose between two and eight seats.");
          if (!quote || quote < BigInt(capacity)) throw new Error("Enter a valid total price above zero.");
          if (!StrKey.isValidEd25519PublicKey(recipient) && !StrKey.isValidContract(recipient)) throw new Error("Enter a valid Stellar driver address.");
          const organizer = wallets.active === "Connected wallet"
            ? await wallets.activeSigner(notice) : await wallets.ensure("Organizer", notice);
          if (recipient === wallets.demoAddress("Operator")) await wallets.ensure("Operator");
          const { timestamp } = await ledgerNow();
          const closeAt = timestamp + duration * 60;
          const lockAt = closeAt - earlyLock * 60;
          const id = BigInt(await writeTrip(organizer, "create_trip", {
            organizer: organizer.address, operator: recipient, token: tokenId, quote, capacity,
            lock_time: BigInt(lockAt), deadline: BigInt(closeAt), title: tripTitle,
          }, "Create trip", notice));
          data.remember(id, "created");
          data.refresh();
          if (wallets.active !== "Connected wallet") wallets.select("Organizer");
          navigate(`/t/${id}`);
        });
      }}>
        <div className="fld">
          <label htmlFor="f-title">Trip name <small>{titleBytes} / 48</small></label>
          <input className="inp" id="f-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={48}
            required autoComplete="off" placeholder="Meetup shuttle" />
          <div className="help">Public on chain. No names, phone numbers or addresses.</div>
        </div>
        <div className="fld two">
          <div>
            <label htmlFor="f-quote">Total price <small>for the whole trip</small></label>
            <AmountInput id="f-quote" value={fare} label="Total price in JNY" onChange={setFare}
              stepLabels={["Lower price", "Raise price"]} suffix="JNY" required onStep={(direction) => {
                const next = (quote ?? unit) + BigInt(direction) * unit;
                setFare(amount(next > 0n ? next : unit));
              }} />
          </div>
          <div>
            <label htmlFor="f-seats">Seats <small>2 to 8</small></label>
            <AmountInput id="f-seats" value={seats} label="Seats" onChange={setSeats} required stepLabels={["Fewer seats", "More seats"]}
              onStep={(direction) => setSeats(String(Math.max(2, Math.min(8, (validSeats ? capacity : 5) + direction))))} />
          </div>
        </div>
        <div className="fld">
          <div className="lb">Trip closes in <small>at {clockTime(closePreview)}</small></div>
          <div className="seg" role="group" aria-label="Trip closes in">
            {closeChoices.map(([minutes, label]) => <button key={minutes} type="button" aria-pressed={duration === minutes}
              onClick={() => { setDuration(minutes); if (earlyLock >= minutes) setEarlyLock(0); }}>{label}</button>)}
          </div>
          <div className="help">Riders can join or take their money back until {earlyLock ? clockTime(closePreview - earlyLock * 60) : "then"}.</div>
        </div>
        <div className="fld two">
          <div>
            <label htmlFor="f-driver">Driver's address <small>paid at close</small></label>
            <input className="inp addr" id="f-driver" value={driver} onChange={(event) => setDriver(event.target.value)} required spellCheck={false} />
            <div className="help">{driver === wallets.demoAddress("Operator") ? "Your demo Operator wallet is filled in."
              : <button className="link" type="button" onClick={() => setDriver(wallets.demoAddress("Operator"))}>Use demo driver</button>}</div>
          </div>
          <div>
            <div className="lb">Stop new riders <small>optional</small></div>
            <div className="seg early" role="group" aria-label="Stop new riders">
              {lockChoices.map(([minutes, label]) => <button key={minutes} type="button" disabled={minutes >= duration}
                aria-pressed={earlyLock === minutes} onClick={() => setEarlyLock(minutes)}>{label}</button>)}
            </div>
          </div>
        </div>
        <div className="fld">
          <Button type="submit" wide disabled={action.busy}>{submitLabel}</Button>
          {action.error && <ErrorLine error={action.error} retry={action.errorCode ? undefined : action.retry} />}
        </div>
      </form>
      <aside className="card prev" aria-label="What riders will see">
        <h3><Icon name="spark" />What riders will see<span className="aside">closes {clockTime(closePreview)}</span></h3>
        <b className="preview-title">{title.trim() || "Untitled trip"}</b>
        {validSeats && <SeatBoxes count={capacity} />}
        <div className="seats-k"><span>All seats empty</span><span>{quote ? `${jny(quote)} total` : "Set a total price"}</span></div>
        {validSeats && quote && <div className="ladder">
          {Array.from({ length: capacity }, (_, index) => {
            const count = capacity - index;
            const share = ceilShare(quote, count);
            const width = Number(share * 10_000n / quote) / 100;
            return <div className="lad" key={count}>
              <span>{count} {count === 1 ? "rider" : "riders"}</span><span className="bar"><i style={{ width: `${width}%` }} /></span>
              <b>{amount(share)} each</b>
            </div>;
          })}
        </div>}
        <Hint className="note">If nobody can cover the total together, every rider gets their full pledge back.</Hint>
      </aside>
    </div>
  </section>;
}
