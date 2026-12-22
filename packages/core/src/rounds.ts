/** Where a round stands, and what each ticket gets. Everything here follows from stored data and the time. */
import type { Market, Ticket } from "./ledger.ts";
import { halfBack, halfLost, limit, settlement, ticketsLeft, type Settlement } from "./money.ts";

export type Phase =
  /** Tickets are on sale, or would be if there were room. */
  | "open"
  /** Closed, and the creator still has time to pick. */
  | "choosing"
  /** Picked. Some tickets are still sealed. */
  | "opening"
  /** Every ticket is open. Some are not paid yet, or the rest of the prize hasn't moved. */
  | "paying"
  | "finished"
  /** The creator missed the date, and nobody has cancelled the round yet. */
  | "missed"
  | "refunding"
  | "refunded";

export function phaseOf({ round, state }: Pick<Market, "round" | "state">, now: number): Phase {
  const unpaid = state.paid < state.tickets || !state.settled;
  if (state.cancelled) return unpaid ? "refunding" : "refunded";
  if (state.revealed) return state.opened < state.tickets ? "opening" : unpaid ? "paying" : "finished";
  if (now < Number(round.closes[2])) return "open";
  return now < Number(round.decide_by) ? "choosing" : "missed";
}

/** 0, 1 or 2 while tickets are on sale. */
export function periodOf({ round }: Pick<Market, "round">, now: number): 0 | 1 | 2 | undefined {
  const period = round.closes.findIndex((close) => now < Number(close));
  return period < 0 ? undefined : period as 0 | 1 | 2;
}

export const roomIn = ({ round, state }: Pick<Market, "round" | "state">): number =>
  ticketsLeft(round.prize, round.ticket, state.tickets);

/** The most that `count` right tickets bought now can end with, their price included. */
export function mostFor({ round, state }: Pick<Market, "round" | "state">, count: number): bigint {
  const tickets = BigInt(count);
  const share = (round.prize - BigInt(state.tickets) * halfLost(round.ticket)) / tickets;
  const cap = limit(round.ticket, state.base);
  return tickets * (round.ticket + (share < cap ? share : cap));
}

/** The most one right ticket can earn on top of its price: every other ticket is wrong, and the limit still holds. */
export function mostEarned({ round, state }: Pick<Market, "round" | "state">): bigint {
  const others = BigInt(Math.max(0, state.tickets - 1));
  const pot = round.prize - others * halfLost(round.ticket);
  const cap = limit(round.ticket, state.base);
  return pot < cap ? pot : cap;
}

/** Tickets on each answer. `picks` are what the tickets back, and null is a ticket that says nothing. */
export function countPicks(answers: number, picks: (number | null)[]): number[] {
  const counts = Array.from({ length: answers }, () => 0);
  for (const pick of picks) if (pick !== null) counts[pick] = (counts[pick] ?? 0) + 1;
  return counts;
}

export interface Outcome extends Settlement {
  /** What each ticket gets, in the order they were bought. */
  payouts: bigint[];
  /** How many tickets back a picked answer. */
  right: number;
  counts: number[];
}

/** What happens to every unit if the creator picks `picked`, given what each ticket backs. */
export function outcomeOf(market: Market, picked: number[], picks: (number | null)[]): Outcome {
  const { round, state, tickets } = market;
  const isRight = (index: number) => {
    const pick = picks[index];
    return typeof pick === "number" && picked.includes(pick);
  };
  const won: [number, number, number] = [0, 0, 0];
  tickets.forEach((ticket, index) => { if (isRight(index)) won[ticket.period] += 1; });
  const counts = countPicks(state.answers, picks);
  const sums = settlement({
    ticket: round.ticket, prize: round.prize, base: state.base, picked: Math.max(1, picked.length),
    tickets: tickets.length, favourite: Math.max(0, ...counts), won,
  });
  const untouched = tickets.length === 0;
  return {
    ...sums,
    ...(untouched && { returned: round.prize, destroyed: 0n }),
    counts,
    right: won[0] + won[1] + won[2],
    payouts: tickets.map((ticket, index) =>
      (isRight(index) ? round.ticket + sums.extra[ticket.period] : halfBack(round.ticket))),
  };
}

/** What a ticket gets in a round that is decided. Call it once every ticket is open. */
export function payoutsOf(market: Market): bigint[] {
  if (!market.state.revealed) return market.tickets.map(() => market.round.ticket);
  return outcomeOf(market, market.state.picked, market.tickets.map(({ pick }) => pick)).payouts;
}

/** Everyone who holds a ticket, once each, in the order they joined. */
export const peopleIn = (tickets: Pick<Ticket, "who">[]): string[] => [...new Set(tickets.map(({ who }) => who))];
