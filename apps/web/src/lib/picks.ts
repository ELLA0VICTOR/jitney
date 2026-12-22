/**
 * What you backed. Nobody but the creator can read a sealed ticket, not even its buyer, so your own
 * picks are written down in this browser and nowhere else.
 */
import type { Market, Seal, Ticket } from "@market/core";
import { recall, remember } from "./storage.ts";

type Picks = Record<string, number>;
const keyFor = (market: string, address: string) => `market.picks.${market}.${address}`;
const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

export function rememberPicks(market: string, address: string, seals: Seal[], answer: number) {
  const picks = recall<Picks>(keyFor(market, address), {});
  for (const { hidden } of seals) picks[hex(hidden)] = answer;
  remember(keyFor(market, address), picks);
}

/** What one of your tickets backs: the public pick, or your own note. `undefined` if this browser doesn't know. */
export function ownPick(market: Pick<Market, "id" | "state">, ticket: Ticket): number | undefined {
  if (ticket.pick !== null) return ticket.pick;
  if (!ticket.seal || market.state.revealed) return undefined;
  return recall<Picks>(keyFor(market.id, ticket.who), {})[hex(ticket.seal.hidden)];
}
