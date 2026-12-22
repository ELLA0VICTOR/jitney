/** The time as Testnet sees it. Contracts go by the ledger's clock, not by this device's. */
import { useSyncExternalStore } from "react";
import { server } from "./config.ts";

let offset: number | undefined;
let asked: Promise<void> | undefined;

async function measure() {
  const { closeTime } = await server.getLatestLedger();
  // A ledger is a few seconds old when it arrives, so the largest difference seen is the closest.
  const difference = Number(closeTime) - Date.now() / 1_000;
  offset = offset === undefined ? difference : Math.max(offset, difference);
}

/** Resolves once the app knows Testnet's time. */
export function clockReady(): Promise<void> {
  asked ??= measure().catch((error: unknown) => { asked = undefined; throw error; });
  return asked;
}

export const chainNow = () => Date.now() / 1_000 + (offset ?? 0);

let second = Math.floor(Date.now() / 1_000);
const listeners = new Set<() => void>();
setInterval(() => {
  second = Math.floor(chainNow());
  listeners.forEach((tell) => tell());
}, 1_000);
const subscribe = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };

/** Testnet's time in whole seconds. The component draws again every second. */
export const useNow = () => useSyncExternalStore(subscribe, () => second);
