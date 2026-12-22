/** One thing the visitor asked for, with every real step it takes on Testnet. */
import { plainError, sendCall, type Sent, type Signer } from "@market/core";
import type { xdr } from "@stellar/stellar-sdk";
import { useCallback, useRef, useState } from "react";
import { useAccounts, type Account } from "./accounts.tsx";
import { chainNow } from "./clock.ts";
import { PASSPHRASE, server } from "./config.ts";
import type { Say } from "./funding.ts";

export interface Line { text: string; hash?: string; done?: boolean }
/** One of the visitor's accounts, or any other key this page holds. */
export type Who = Account["id"] | Signer;

export interface Tools {
  say: Say;
  /** Sends one call and waits until it is confirmed. */
  call: (text: string, operation: xdr.Operation | (() => xdr.Operation), as?: Who) => Promise<Sent>;
  /** Waits until Testnet's clock is past `time`. */
  until: (time: number, why: string) => Promise<void>;
}

export interface Job {
  busy: boolean;
  lines: Line[];
  error: string;
  /** Resolves to `undefined` if it failed. The reason is in `error`. */
  run: <T>(work: (tools: Tools) => Promise<T>) => Promise<T | undefined>;
  clear: () => void;
}

export function useJob(): Job {
  const { signer, approveFee, refreshPurse } = useAccounts();
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const running = useRef(false);

  const run = useCallback(async <T,>(work: (tools: Tools) => Promise<T>) => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    setError("");
    setLines([]);
    let count = 0;
    const say = (text: string) => {
      setLines((before) => [...before, { text }]);
      count += 1;
      return count - 1;
    };
    const change = (at: number, part: Partial<Line>) =>
      setLines((before) => before.map((line, index) => (index === at ? { ...line, ...part } : line)));
    const tools: Tools = {
      say,
      async call(text, operation, as) {
        const who = typeof as === "object" ? as : await signer(say, as);
        const line = say(text);
        const sent = await sendCall({
          server, passphrase: PASSPHRASE, signer: who, operation,
          approveFee: as === undefined ? approveFee : undefined,
          onHash: (hash) => change(line, { hash }),
        });
        change(line, { hash: sent.hash, done: true });
        return sent;
      },
      async until(time, why) {
        const wait = time - chainNow();
        if (wait <= 0) return;
        const line = say(`${why} About ${Math.ceil(wait)} seconds.`);
        await new Promise((resolve) => setTimeout(resolve, wait * 1_000));
        change(line, { done: true });
      },
    };
    try {
      return await work(tools);
    } catch (cause) {
      setError(plainError(cause));
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
      refreshPurse().catch(() => undefined);
    }
  }, [approveFee, refreshPurse, signer]);

  return { busy, lines, error, run, clear: useCallback(() => { setLines([]); setError(""); }, []) };
}
