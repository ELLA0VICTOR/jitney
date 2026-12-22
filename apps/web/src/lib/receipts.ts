/** Every transaction of one market, from the events its contract wrote. Testnet's servers keep about a week of them. */
import { scValToNative } from "@stellar/stellar-sdk";
import { useEffect, useState } from "react";
import { server } from "./config.ts";

const SECONDS_PER_LEDGER = 4.5;
const MOST_PAGES = 30;

export interface Receipt { hash: string; at: number; name: string; count: number }
export interface Receipts { list: Receipt[]; /** Older ones are gone from the servers. */ cut: boolean }

const ledgerOf = (cursor: string) => Number(BigInt(cursor.split("-")[0] ?? 0) >> 32n);

export async function readReceipts(market: string, openedAt: number): Promise<Receipts> {
  const { latestLedger, oldestLedger } = await server.getHealth() as { latestLedger: number; oldestLedger: number };
  const start = latestLedger - Math.ceil((Date.now() / 1_000 - openedAt) / SECONDS_PER_LEDGER) - 60;
  const filters = [{ type: "contract" as const, contractIds: [market] }];
  const found = new Map<string, Receipt>();
  let page = await server.getEvents({ filters, startLedger: Math.max(start, oldestLedger + 5), limit: 200 });
  for (let read = 0; read < MOST_PAGES; read += 1) {
    for (const { txHash, topic, ledgerClosedAt } of page.events) {
      const name = topic[0] ? String(scValToNative(topic[0])) : "";
      const key = `${txHash}.${name}`;
      const known = found.get(key);
      if (known) known.count += 1;
      else found.set(key, { hash: txHash, at: Date.parse(ledgerClosedAt) / 1_000, name, count: 1 });
    }
    if (!page.cursor || ledgerOf(page.cursor) >= latestLedger || found.size && [...found.values()].at(-1)?.name === "settled") break;
    page = await server.getEvents({ filters, cursor: page.cursor, limit: 200 });
  }
  const list = [...found.values()];
  return { list, cut: !list.some(({ name }) => name === "opened") };
}

/** Reads again whenever the market has changed. */
export function useReceipts(market: string, openedAt: number, version: string) {
  const [state, setState] = useState<{ value?: Receipts; failed: boolean }>({ failed: false });
  useEffect(() => {
    let stopped = false;
    readReceipts(market, openedAt).then(
      (value) => { if (!stopped) setState({ value, failed: false }); },
      () => { if (!stopped) setState((before) => ({ ...before, failed: true })); },
    );
    return () => { stopped = true; };
  }, [market, openedAt, version]);
  return state;
}
