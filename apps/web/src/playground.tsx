import { useState } from "react";
import { ceilShare, preview, select } from "@jitney/core";
import { Hint, Odometer, amount, hintText } from "./components";
import { Icon } from "./icon";
import { order, unit } from "./landing-example";
import { SeatStage } from "./seat-stage";

const presets = {
  "Fifth rider": { quote: 60, seats: 5, caps: [20, 20, 20, 12, 12] },
  "Not enough": { quote: 60, seats: 5, caps: [20, 20, 12] },
  "Waitlist": { quote: 30, seats: 3, caps: [4, 4, 4, 10, 10, 10] },
};

export function Playground() {
  const [model, setModel] = useState(presets["Fifth rider"]);
  const [preset, setPreset] = useState<keyof typeof presets | null>("Fifth rider");
  const { quote, seats, caps } = model;
  const quoteUnits = BigInt(quote) * unit;
  const capUnits = caps.map((cap) => BigInt(cap) * unit);
  const result = preview(quoteUnits, capUnits, seats);
  const allocation = select(quoteUnits, capUnits, seats);
  const refunds = capUnits.map((cap, index) => cap - allocation.charges[index]);
  const back = refunds.reduce((total, refund) => total + refund, 0n);
  const full = caps.length >= seats * 2;

  function change(nextQuote: number, nextSeats: number, nextCaps: number[]) {
    setPreset(null);
    setModel({
      quote: nextQuote, seats: nextSeats,
      caps: nextCaps.slice(0, nextSeats * 2).map((cap) => Math.min(cap, nextQuote)),
    });
  }

  const stepQuote = (direction: number) => change(Math.min(240, Math.max(seats, quote + direction * (quote >= 100 ? 5 : 1))), seats, caps);
  const stepSeats = (direction: number) => {
    const count = Math.min(8, Math.max(2, seats + direction));
    change(Math.max(quote, count), count, caps);
  };

  return <section className="band sec" id="try">
    <div className="wrap">
      <h2 className="h2" data-r="">Try the fifth rider.</h2>
      <p className="sub" data-r="" style={order(1)}>Move anyone's max and watch who gets a seat. This runs the same seat rule the contract runs at close, right here in your browser.</p>
      <div className="play">
        <div data-r="" style={order(2)}>
          <div className="presets" role="group" aria-label="Example trips">
            {(Object.keys(presets) as (keyof typeof presets)[]).map((name) => <button key={name} type="button" aria-pressed={name === preset} onClick={() => {
              setModel(presets[name]);
              setPreset(name);
            }}>{name}</button>)}
          </div>
          <div className="knobs">
            <div className="knob"><label htmlFor="q-out">Operator quote</label><div className="step-ctl">
              <button type="button" aria-label="Lower the quote" onClick={() => stepQuote(-1)}><Icon name="minus" /></button>
              <output id="q-out">{quote}</output>
              <button type="button" aria-label="Raise the quote" onClick={() => stepQuote(1)}><Icon name="plus" /></button>
            </div></div>
            <div className="knob"><label htmlFor="s-out">Seats</label><div className="step-ctl">
              <button type="button" aria-label="Fewer seats" onClick={() => stepSeats(-1)}><Icon name="minus" /></button>
              <output id="s-out">{seats}</output>
              <button type="button" aria-label="More seats" onClick={() => stepSeats(1)}><Icon name="plus" /></button>
            </div></div>
          </div>
          <div className="riders">
            {caps.map((cap, index) => <div className="rider" key={index}>
              <span>Rider {index + 1}</span>
              <input type="range" min="1" max={quote} value={cap} aria-label={`Rider ${index + 1} max`}
                onChange={(event) => change(quote, seats, caps.map((current, rider) => rider === index ? Number(event.target.value) : current))} />
              <output>{cap}</output>
              <button type="button" className="rm" aria-label={`Remove rider ${index + 1}`}
                onClick={() => change(quote, seats, caps.filter((_, rider) => rider !== index))}><Icon name="x" /></button>
            </div>)}
          </div>
          <button type="button" className="add" disabled={full} onClick={() => {
            const threshold = ceilShare(quoteUnits, seats);
            change(quote, seats, [...caps, Number((threshold + unit - 1n) / unit)]);
          }}><Icon name="plus" />Add a rider</button>
        </div>
        <div data-r="" style={order(3)}>
          <div className="out-top">
            <div className="big"><Odometer value={result.seatedIfClosedNow ? amount(result.maxShareIfClosedNow) : null} /><span className="unit">JNY each</span></div>
            <p aria-live="polite">{result.seatedIfClosedNow
              ? `${result.seatedIfClosedNow} of ${seats} seats filled. The operator gets ${quote}, and ${amount(back)} JNY goes back to riders.`
              : `No group can pay ${quote} within everyone's max, so the operator gets nothing and everyone takes their pledge back.`}</p>
          </div>
          <div className="sbox"><SeatStage quote={quoteUnits} capacity={seats} riders={capUnits.map((cap) => ({ cap, present: true }))} settled /></div>
          <Hint className="out-hint">{hintText(quoteUnits, capUnits, seats)}</Hint>
          <table className="ot"><thead><tr><th>Rider</th><th>Max</th><th>Pays</th><th>Gets back</th></tr></thead>
            <tbody>{caps.map((cap, index) => <tr key={index}><td>Rider {index + 1}</td><td>{cap}</td><td>{amount(allocation.charges[index])}</td><td>{amount(refunds[index])}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </div>
  </section>;
}
