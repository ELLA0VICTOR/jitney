/**
 * The money rule. It repeats `contracts/market/src/money.rs` to the last unit, so the order of
 * the divisions matters. Every amount is a whole number in the token's smallest unit.
 */

/** Early tickets count for more. */
export const WEIGHTS = [3n, 2n, 1n] as const;
/** The prize must be worth at least this many tickets. */
export const MIN_ROOM = 10n;

/** A round once every ticket is open. */
export interface Sums {
  ticket: bigint;
  prize: bigint;
  /** Opening answers that count for the limit on winnings. */
  base: number;
  picked: number;
  tickets: number;
  /** Tickets on the crowd's favourite. */
  favourite: number;
  /** Winning tickets by period. */
  won: readonly [number, number, number];
}

const max = (left: bigint, right: bigint) => (left > right ? left : right);
const min = (left: bigint, right: bigint) => (left < right ? left : right);

/** What a wrong ticket gets back. */
export const halfBack = (ticket: bigint) => ticket / 2n;
/** What a wrong ticket loses. */
export const halfLost = (ticket: bigint) => ticket - halfBack(ticket);

/** How many more tickets fit under the prize. */
export const ticketsLeft = (prize: bigint, ticket: bigint, tickets: number) =>
  Number(max(0n, prize / ticket - BigInt(tickets)));

/** The most a right ticket can earn on top of its price. */
export function limit(ticket: bigint, base: number, picked = 1): bigint {
  const answers = BigInt(base);
  const picks = BigInt(picked);
  const covered = (ticket * answers * 9n) / 10n;
  const halves = halfBack(ticket) * (answers - picks);
  return max(0n, (covered - halves - ticket * picks) / picks);
}

const wrong = (sums: Sums) => BigInt(sums.tickets - sums.won[0] - sums.won[1] - sums.won[2]);

/** What a right ticket from `period` (0, 1 or 2) earns on top of its price. */
export function extra(sums: Sums, period: 0 | 1 | 2): bigint {
  const shares = WEIGHTS.reduce((sum, weight, at) => sum + weight * BigInt(sums.won[at] ?? 0), 0n);
  if (shares === 0n) return 0n;
  const pot = sums.prize - wrong(sums) * halfLost(sums.ticket);
  return min((pot * WEIGHTS[period]) / shares, limit(sums.ticket, sums.base, sums.picked));
}

export interface Settlement {
  /** Winnings on top of the ticket price, by period. */
  extra: [bigint, bigint, bigint];
  /** All winnings on top of ticket prices. */
  extras: bigint;
  /** Back to all the wrong tickets together. */
  halves: bigint;
  /** Back to the creator. */
  returned: bigint;
  destroyed: bigint;
}

export function settlement(sums: Sums): Settlement {
  const each: Settlement["extra"] = [extra(sums, 0), extra(sums, 1), extra(sums, 2)];
  const extras = each.reduce((sum, value, at) => sum + value * BigInt(sums.won[at] ?? 0), 0n);
  const half = halfLost(sums.ticket);
  const lost = wrong(sums) * half;
  const aboveHalf = max(0n, limit(sums.ticket, sums.base) - half);
  const favourite = half * BigInt(sums.tickets) + aboveHalf * BigInt(sums.favourite);
  const bill = min(max(favourite, lost + extras), sums.prize);
  return {
    extra: each,
    extras,
    halves: wrong(sums) * halfBack(sums.ticket),
    returned: sums.prize - bill,
    destroyed: lost + bill - extras,
  };
}
