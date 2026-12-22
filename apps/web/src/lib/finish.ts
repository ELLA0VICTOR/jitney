/** Opens every ticket, pays everyone and settles. Anyone can press it, and anyone can carry on where it stopped. */
import { phaseOf, type Market } from "@market/core";
import { chainNow } from "./clock.ts";
import { bareCall, marketCall } from "./config.ts";
import type { Tools, Who } from "./job.ts";
import { loadMarket } from "./markets.ts";

/** Testnet can open 80 tickets in one transaction. Half of that leaves room if its limits change. */
const OPEN_AT_ONCE = 40;
/** Each payment writes two events, and about 30 fill what one transaction may write. */
const PAY_AT_ONCE = 20;

export async function finishMarket(start: Market, { call }: Tools, onChange: (market: Market) => void, as?: Who) {
  const { id } = start;
  let market = start;
  const step = async (text: string, operation: ReturnType<typeof marketCall>) => {
    await call(text, operation, as);
    market = (await loadMarket(id)) ?? market;
    onChange(market);
  };
  if (phaseOf(market, chainNow()) === "missed") await step("Cancelling, because the creator never picked", bareCall(id, "cancel"));
  while (market.state.revealed && market.state.opened < market.state.tickets) {
    const { opened, tickets } = market.state;
    const last = Math.min(opened + OPEN_AT_ONCE, tickets);
    await step(`Opening tickets ${opened + 1} to ${last} of ${tickets}`, marketCall(id, "open", { count: OPEN_AT_ONCE }));
  }
  while (market.state.paid < market.state.tickets) {
    const batch = market.tickets.flatMap(({ paid }, number) => (paid ? [] : [number])).slice(0, PAY_AT_ONCE);
    const paid = market.state.paid;
    await step(`Paying tickets, ${paid + batch.length} of ${market.state.tickets}`, marketCall(id, "pay_many", { tickets: batch }));
  }
  if (!market.state.settled) {
    await step(market.state.cancelled ? "Destroying the prize" : "Settling the rest of the prize", bareCall(id, "settle"));
  }
  return market;
}
