/** Every ticket of a market as an envelope: free, sealed, yours, or open once the creator has picked. */
import { plural } from "../lib/format.ts";
import type { Facts } from "./facts.ts";

const MOST = 160;

export function Envelopes({ facts }: { facts: Facts }) {
  const { market, phase, mine, picks, room } = facts;
  const { picked, revealed } = market.state;
  const sold = market.tickets.length;
  const all = phase === "open" ? sold + room : sold;
  if (!all) return null;
  // A very large market draws one envelope for several tickets.
  const each = Math.ceil(all / MOST);
  const look = (number: number) => {
    if (number >= sold) return "free";
    const pick = picks[number];
    if (revealed) return typeof pick === "number" && picked.includes(pick) ? "win" : "out";
    return mine.includes(number) ? "yours" : "shut";
  };
  const words = revealed ? `${sold} tickets, all in the open` : phase === "open" ? `${sold} of ${all} tickets taken` : plural(sold, "sealed ticket");
  return (
    <div className="envs pad">
      <div aria-hidden="true">{Array.from({ length: Math.ceil(all / each) }, (_, index) => <i key={index} className={look(index * each)} />)}</div>
      <p>{words}{each > 1 && `. One envelope is ${each} tickets`}{!revealed && mine.length > 0 && `. Yours ${mine.length === 1 ? "is" : "are"} outlined in yellow`}</p>
    </div>
  );
}
