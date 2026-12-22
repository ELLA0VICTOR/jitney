/** How old accounts were when they bought a ticket. Horizon knows an account's first transaction. */
import { useEffect, useState } from "react";
import { HORIZON_URL } from "./config.ts";

const AT_ONCE = 6;
const found = new Map<string, Promise<number | undefined>>();

async function askCreated(address: string): Promise<number | undefined> {
  try {
    const response = await fetch(`${HORIZON_URL}/accounts/${address}/operations?order=asc&limit=1`, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return undefined;
    const body = await response.json() as { _embedded?: { records?: { type?: string; account?: string; created_at?: string }[] } };
    const first = body._embedded?.records?.[0];
    // Only the operation that made the account tells its age. Anything else means the start is missing.
    if (first?.type !== "create_account" || first.account !== address || !first.created_at) return undefined;
    return Date.parse(first.created_at) / 1_000;
  } catch {
    return undefined;
  }
}

function createdAt(address: string): Promise<number | undefined> {
  const known = found.get(address);
  if (known) return known;
  const asked = askCreated(address);
  found.set(address, asked);
  return asked;
}

const none: ReadonlyMap<string, number | undefined> = new Map();

/** When each account was made, in seconds. `undefined` where it can't be read, and no map until all are asked. */
export function useCreated(addresses: string[]): ReadonlyMap<string, number | undefined> | undefined {
  const wanted = addresses.join();
  const [state, setState] = useState<{ wanted: string; ages: ReadonlyMap<string, number | undefined> }>();
  useEffect(() => {
    let stopped = false;
    const list = wanted ? wanted.split(",") : [];
    void (async () => {
      const ages = new Map<string, number | undefined>();
      for (let start = 0; start < list.length && !stopped; start += AT_ONCE) {
        const part = list.slice(start, start + AT_ONCE);
        const times = await Promise.all(part.map(createdAt));
        part.forEach((address, index) => ages.set(address, times[index]));
      }
      if (!stopped) setState({ wanted, ages });
    })();
    return () => { stopped = true; };
  }, [wanted]);
  if (!wanted) return none;
  return state?.wanted === wanted ? state.ages : undefined;
}
