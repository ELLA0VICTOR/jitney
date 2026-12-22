import { phaseOf, roomIn, type Market } from "@market/core";
import type { ReactNode } from "react";
import { SAMPLES } from "../lib/config.ts";
import { left, money, plural } from "../lib/format.ts";
import { Crowd, Photo } from "../ui/bits.tsx";

const PARTS = 28;

/** How much of the prize's room is taken, in small parts. The words beside it say the same. */
export function Meter({ filled }: { filled: number }) {
  const on = filled > 0 ? Math.max(1, Math.floor(filled * PARTS)) : 0;
  return <div className="meter" aria-hidden="true">{Array.from({ length: PARTS }, (_, part) => <i key={part} className={part < on ? "on" : ""} />)}</div>;
}
export function fillOf(market: Market): number {
  const taken = market.tickets.length;
  return taken ? taken / (taken + roomIn(market)) : 0;
}

export function CellBody({ photo, question, prize, state, time, filled, crowd, sample = false }: {
  photo: string; question: string; prize: bigint; state: string; time: string; filled: number; crowd: ReactNode; sample?: boolean;
}) {
  return (
    <>
      <Photo name={photo} />
      <div className="cb">
        <h2>{question}</h2>
        <div className="pz"><span><b>{money(prize)}</b> prize</span>{crowd}</div>
        <Meter filled={filled} />
        <div className="cf"><span>{state}</span><span>{time}</span></div>
        {sample && <p className="smp">Sample question, opened by us</p>}
      </div>
    </>
  );
}

const WORDS = {
  choosing: "Being decided", opening: "Winner picked", paying: "Winner picked", finished: "Winner picked",
  missed: "Never picked", refunding: "Refunded", refunded: "Refunded",
};

/** What the list says about a market in a few words, and how long is left. */
export function stateOf(market: Market, now: number): [string, string] {
  const phase = phaseOf(market, now);
  if (phase !== "open") return [WORDS[phase], ""];
  const room = roomIn(market);
  return [room ? `${plural(room, "ticket")} left` : "Full for now", `Closes in ${left(Number(market.round.closes[2]) - now)}`];
}
export const shortState = (market: Market, now: number) => stateOf(market, now).filter(Boolean).join(" · ");

export function CellFor({ market, me, now }: { market: Market; me: string; now: number }) {
  const [state, time] = stateOf(market, now);
  return (
    <CellBody photo={market.texts.photo} question={market.texts.question} prize={market.round.prize} state={state} time={time} filled={fillOf(market)}
      crowd={<Crowd tickets={market.tickets} me={me} most={3} size={26} />} sample={SAMPLES.has(market.id)} />
  );
}
