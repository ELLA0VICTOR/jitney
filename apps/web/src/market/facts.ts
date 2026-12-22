/** What one visitor can know about a market. Every part of the page draws from this. */
import { countPicks, outcomeOf, payoutsOf, phaseOf, roomIn, secretFromBytes, type Market, type Outcome, type Phase } from "@market/core";
import { isHidden } from "../lib/markets.ts";
import { ownPick } from "../lib/picks.ts";
import { readTicket } from "../lib/round-keys.ts";

export interface Facts {
  market: Market;
  phase: Phase;
  now: number;
  /** The visitor asked this question. */
  asked: boolean;
  /** The visitor can read every ticket: the creator with the key, or anyone after the pick. */
  canRead: boolean;
  /** What each ticket backs. `undefined` where this visitor can't know. */
  picks: (number | null | undefined)[];
  /** Readable tickets on each answer. */
  counts: number[];
  /** The visitor's own tickets, by number. */
  mine: number[];
  room: number;
  full: boolean;
  staked: bigint;
  /** Each ticket's money, once every ticket is open or the round is refunded. */
  payouts: bigint[] | undefined;
  outcome: Outcome | undefined;
}

export function factsOf(market: Market, address: string, key: bigint | undefined, now: number): Facts {
  const { state, tickets, round } = market;
  const phase = phaseOf(market, now);
  const asked = round.creator === address;
  const allOpen = state.revealed !== null && state.opened === state.tickets;
  // After the pick the key is public, so nobody has to wait for the contract to read the tickets.
  const known = state.revealed ? secretFromBytes(state.revealed) : asked ? key : undefined;
  const picks = tickets.map((ticket, number) => {
    if (state.revealed && number < state.opened) return ticket.pick;
    if (known) return readTicket(market.id, number, ticket, known);
    return ticket.who === address ? ownPick(market, ticket) : ticket.pick ?? undefined;
  });
  const room = roomIn(market);
  return {
    market, phase, now, asked, picks, room,
    canRead: state.revealed !== null || asked && key !== undefined,
    counts: countPicks(state.answers, picks.map((pick) => pick ?? null)),
    mine: tickets.flatMap(({ who }, number) => (who === address ? [number] : [])),
    full: phase === "open" && room === 0,
    staked: BigInt(state.tickets) * round.ticket,
    payouts: allOpen || state.cancelled ? payoutsOf(market) : undefined,
    outcome: allOpen ? outcomeOf(market, state.picked, tickets.map(({ pick }) => pick)) : undefined,
  };
}

export const titleOf = (market: Market, answer: number) =>
  (isHidden(market.id, answer) ? "An answer this app hides" : market.answers[answer]?.title ?? "No answer");
export const titlesOf = (market: Market, answers: number[]) => answers.map((answer) => titleOf(market, answer)).join(" and ");

/** How many answers may win together. One in a grant round, else half the opening answers, five at most. */
export const mostPicks = ({ round, state }: Market) => (round.grant > 0n ? 1 : Math.max(1, Math.min(5, state.base >> 1)));

/** Tickets on one answer that belong to the visitor. */
export const mineOn = ({ mine, picks }: Facts, answer: number) => mine.filter((number) => picks[number] === answer).length;

export const sum = (amounts: bigint[]) => amounts.reduce((total, amount) => total + amount, 0n);
export const payoutOf = ({ payouts }: Facts, numbers: number[]) => (payouts ? sum(numbers.map((number) => payouts[number] ?? 0n)) : 0n);

export function crowdLine({ counts, market }: Facts): string {
  const { picked, tickets } = market.state;
  if (!tickets) return "Nobody bought a ticket.";
  const most = Math.max(...counts);
  if (!most) return "No ticket opened to a real answer.";
  const best = counts.flatMap((count, answer) => (count === most ? [answer] : []));
  const [first = 0] = best;
  if (best.length > 1) {
    return `${best.length} answers shared the crowd’s first place, with ${most} of ${tickets} tickets each. ${best.some((answer) => picked.includes(answer)) ? "The pick was one of them." : "The creator picked another."}`;
  }
  return picked.includes(first)
    ? `The pick was also the crowd’s favourite, with ${most} of ${tickets} tickets.`
    : `The crowd’s favourite was ${titleOf(market, first)}, with ${most} of ${tickets} tickets. The creator picked another.`;
}

