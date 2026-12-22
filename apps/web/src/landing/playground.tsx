import { useState } from "react";
import { figure, money, plural } from "../lib/format.ts";
import { Tile } from "./art.tsx";
import { Odometer } from "./odometer.tsx";
import { favourite, firstPeriod, sample, settled, total, votes } from "./sample.ts";

const NONE = -1;
const staked = BigInt(total) * sample.price;
const everything = sample.prize + staked;

/** Every sum on the yellow band, for one pick or for no pick at all. */
function sums(pick: number) {
  if (pick === NONE) return { best: sample.price, right: 0n, others: staked, destroyed: sample.prize, back: 0n };
  const { extra, extras, halves, destroyed, returned } = settled(pick);
  return {
    best: sample.price + extra[firstPeriod(pick)],
    right: BigInt(votes[pick] ?? 0) * sample.price + extras,
    others: halves, destroyed, back: returned,
  };
}

function lesson(pick: number): string {
  if (pick === NONE) return "The company loses its whole prize for wasting everyone’s time, so not picking is the most expensive thing it can do.";
  const mine = votes[pick] ?? 0;
  if (mine < (votes[favourite] ?? 0)) {
    return `Only ${mine === 1 ? "one ticket" : `${mine} tickets`} got this right. The company still pays what the crowd’s favourite would have cost, so picking a long shot never saves it money.`;
  }
  return "Each wrong ticket costs the company as much as the person who bought it, so a fake round is never cheap. Winnings are capped, and what’s left of the prize goes back.";
}

export function Playground() {
  const [pick, setPick] = useState(favourite);
  const none = pick === NONE;
  const mine = votes[pick] ?? 0;
  const { best, right, others, destroyed, back } = sums(pick);
  const width = (amount: bigint) => ({ width: `${(Number(amount) / Number(everything)) * 100}%` });
  return (
    <section className="band sec" id="try"><div className="wrap">
      <h2 className="h2" data-r>Pick the winner yourself.</h2>
      <p className="sub" data-r style={{ "--i": 1 }}>You are the coffee company now. Choose an answer and see who gets paid. The sums come from the same rule the contract uses.</p>
      <div className="pg">
        <div data-r style={{ "--i": 2 }}>
          <div className="tabs" role="group" aria-label="Examples">
            {([[6, "The crowd favourite"], [7, "A long shot"], [NONE, "Never pick at all"]] as const).map(([example, label]) => (
              <button key={example} aria-pressed={pick === example} onClick={() => setPick(example)}>{label}</button>
            ))}
          </div>
          <div className="opts" role="group" aria-label="Pick the winning answer">
            {sample.answers.map(({ name, art }, index) => (
              <button key={name} aria-pressed={pick === index} onClick={() => setPick(index)}>
                <Tile art={art} /><span>{name}</span><b>{votes[index]}</b>
              </button>
            ))}
          </div>
        </div>
        <div className="res" data-r style={{ "--i": 3 }}>
          <small>{none ? "Every ticket, right or wrong, pays back" : `The earliest ticket on it, bought for ${money(sample.price)}, pays`}</small>
          <div className="bigo">
            <span>$<Odometer value={money(best).slice(1)} /></span>
            <span id="p-side">{none ? "the whole price" : `and a wrong one pays ${money(sample.price / 2n)}`}</span>
          </div>
          <div className="flow" aria-hidden="true"><i className="f-a" style={width(right)} /><i className="f-b" style={width(others)} /><i className="f-c" style={width(destroyed)} /></div>
          <ul className="keys">
            <li><i className="f-a" /><span>{none ? "Paid to winners" : `${plural(mine, "right ticket")}, price and prize`}</span><b>{money(right)}</b></li>
            <li><i className="f-b" /><span>{none ? `${total} tickets, returned in full` : `${total - mine} other tickets, half back`}</span><b>{money(others)}</b></li>
            <li><i className="f-c" /><span>Destroyed, so nobody earns from a wrong ticket</span><b>{money(destroyed)}</b></li>
            <li><i /><span>Back to the coffee company</span><b>{money(back)}</b></li>
          </ul>
          <p>{lesson(pick)}</p>
        </div>
      </div>
    </div></section>
  );
}

const ZIGZAG = `M0 10V5${"l10-5 10 5".repeat(22)}V10z`;
const Edge = ({ side }: { side: "t" | "b" }) => (
  <svg className={`edge ${side}`} viewBox="0 0 440 10" preserveAspectRatio="none"><path d={ZIGZAG} /></svg>
);

export function PrintedReceipt() {
  const { extras, halves, destroyed, returned } = settled(favourite);
  const wins = votes[favourite] ?? 0;
  const winners = BigInt(wins) * sample.price;
  const rows: [string, string, string?][] = [
    ["Prize locked", figure(sample.prize)],
    [`${total} tickets at ${money(sample.price)}`, figure(staked)],
    ["Total in", figure(everything), "sep tot"],
    [`${wins} right tickets returned`, figure(winners), "sep"],
    ["Prize shared by them", figure(extras)],
    [`${total - wins} other tickets, half back`, figure(halves)],
    ["Destroyed", figure(destroyed)],
    ["Back to the company", figure(returned)],
    ["Total out", figure(winners + extras + halves + destroyed + returned), "sep tot"],
    ["Left in the contract", "0.00", "tot"],
  ];
  return (
    <div className="receipt">
      <Edge side="t" />
      <div className="rc-h"><b>{sample.question}</b><small>Settled by the contract. Sample figures.</small></div>
      {rows.map(([label, value, look], index) => (
        <div className={`rl ${look ?? ""}`} key={label} style={{ "--i": index }}><span>{label}</span><b>{value}</b></div>
      ))}
      <div className="stamp">Second claim refused<small>Nothing moved</small></div>
      <Edge side="b" />
    </div>
  );
}
