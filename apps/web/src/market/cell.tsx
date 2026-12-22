import { phaseOf, roomIn, type Market } from "@market/core";
import type { ReactNode } from "react";
import { SAMPLES } from "../lib/config.ts";
import { left, money, plural } from "../lib/format.ts";
import { Crowd, Photo } from "../ui/bits.tsx";

export function CellBody({ photo, question, prize, right, crowd, sample = false }: {
  photo: string; question: string; prize: bigint; right: string; crowd: ReactNode; sample?: boolean;
}) {
  return (
    <>
      <Photo name={photo} /><h2>{question}</h2>{crowd}
      <div className="cf"><span><b>{money(prize)}</b> prize</span><span>{right}</span></div>
      {sample && <p className="smp">Sample question, opened by us</p>}
    </>
  );
}

const WORDS = {
  choosing: "Being decided", opening: "Winner picked", paying: "Winner picked", finished: "Winner picked",
  missed: "Never picked", refunding: "Refunded", refunded: "Refunded",
};

/** What the list says about a market in a few words. */
export function shortState(market: Market, now: number): string {
  const phase = phaseOf(market, now);
  if (phase !== "open") return WORDS[phase];
  const room = roomIn(market);
  return `${room ? `${plural(room, "ticket")} left` : "Full for now"} · ${left(Number(market.round.closes[2]) - now)}`;
}

export const CellFor = ({ market, me, now }: { market: Market; me: string; now: number }) => (
  <CellBody photo={market.texts.photo} question={market.texts.question} prize={market.round.prize} right={shortState(market, now)}
    crowd={<Crowd tickets={market.tickets} me={me} most={6} size={30} />} sample={SAMPLES.has(market.id)} />
);
