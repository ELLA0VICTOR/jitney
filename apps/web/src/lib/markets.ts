/** Markets as they are on Testnet, read again every few seconds while a page shows them. */
import {
  marketAddress, plainError, readMarket, readMarketIds, readMarkets, readRoundsOf, type Market,
} from "@market/core";
import { StrKey } from "@stellar/stellar-sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import { DESK, HIDDEN_ANSWERS, HIDDEN_MARKETS, KINDS, PASSPHRASE, server } from "./config.ts";
import { clockReady } from "./clock.ts";

const LIST_EVERY = 20_000;
const MARKET_EVERY = 5_000;
const known = new Map<string, Market>();
let list: Market[] | undefined;

/** A contract at another address could copy our questions. Only the factory's own markets count. */
const isOurs = ({ id, round }: Market) => marketAddress(PASSPHRASE, DESK, round.creator, round.nonce) === id;
const isListed = (kind: string) => (KINDS as readonly string[]).includes(kind);
export const isHidden = (market: string, answer: number) => HIDDEN_ANSWERS.has(`${market}:${answer}`);

function keep(markets: Market[]): Market[] {
  markets.forEach((market) => known.set(market.id, market));
  return markets;
}

async function loadList(): Promise<Market[]> {
  const ids = (await readMarketIds(server, DESK)).filter((id) => !HIDDEN_MARKETS.has(id));
  list = keep(await readMarkets(server, ids, (texts) => isListed(texts.kind)));
  return list;
}

export async function loadMarket(id: string): Promise<Market | undefined> {
  if (!StrKey.isValidContract(id) || HIDDEN_MARKETS.has(id)) return undefined;
  const market = await readMarket(server, id);
  return market && isOurs(market) ? keep([market])[0] : undefined;
}

export interface Loaded<T> {
  value: T | undefined;
  error: string;
  refresh: () => Promise<T | undefined>;
  /** Shows something newer that was already read. */
  put: (value: T) => void;
}

/** Loads now and every so often, but not while the page is in the background. */
function useLoaded<T>(load: () => Promise<T>, start: T | undefined, every: number): Loaded<T> {
  const [state, setState] = useState<{ load: () => Promise<T>; value: T | undefined; error: string }>({ load, value: start, error: "" });
  const alive = useRef(load);
  const refresh = useCallback(async () => {
    try {
      const [value] = await Promise.all([load(), clockReady()]);
      if (alive.current === load) setState({ load, value, error: "" });
      return value;
    } catch (cause) {
      if (alive.current === load) setState((before) => ({ load, value: before.load === load ? before.value : start, error: plainError(cause) }));
      return undefined;
    }
  }, [load, start]);
  useEffect(() => {
    alive.current = load;
    let timer = 0;
    let stopped = false;
    const next = async () => {
      if (!document.hidden) await refresh();
      if (!stopped) timer = window.setTimeout(() => void next(), every);
    };
    void next();
    return () => { stopped = true; clearTimeout(timer); };
  }, [every, load, refresh]);
  const current = state.load === load ? state : { value: start, error: "" };
  const put = useCallback((value: T) => setState({ load, value, error: "" }), [load]);
  return { value: current.value, error: current.error, refresh, put };
}

export const useMarkets = () => useLoaded(loadList, list, LIST_EVERY);

/** `null` when the address holds no market of ours. */
export function useMarket(id: string): Loaded<Market | null> {
  const load = useCallback(async () => (await loadMarket(id)) ?? null, [id]);
  return useLoaded<Market | null>(load, known.get(id), MARKET_EVERY);
}

/** Every round one creator opened, practice rounds left out. */
export function useRoundsOf(creator: string): Loaded<Market[]> {
  const load = useCallback(async () => {
    const ids = (await readRoundsOf(server, DESK, creator)).filter((id) => !HIDDEN_MARKETS.has(id));
    return keep(await readMarkets(server, ids, (texts) => isListed(texts.kind)));
  }, [creator]);
  return useLoaded(load, undefined, LIST_EVERY);
}
