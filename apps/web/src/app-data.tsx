import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { exampleUnfunded, seedOpen, seedSettled } from "./demo-trips";
import { getTokenBalance, getTrip, jitneyId, type TripSnapshot } from "./network";
import { useWallets } from "./wallets";

const seeded = [seedOpen, seedSettled, exampleUnfunded].filter((id) => id !== undefined);
const storageKey = `jitney.trips.${jitneyId}`;
type Role = "created" | "joined";
type BrowserTrips = Record<string, Role>;

function readTrips(): BrowserTrips {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || "{}");
    if (!saved || typeof saved !== "object") return {};
    return Object.fromEntries(Object.entries(saved).filter(([id, role]) =>
      /^[1-9]\d{0,19}$/.test(id) && BigInt(id) <= (1n << 64n) - 1n && (role === "created" || role === "joined")));
  } catch {
    return {};
  }
}

function useBalance(address: string, revision: number) {
  const [balance, setBalance] = useState<{ address: string; amount: bigint }>();
  useEffect(() => {
    let current = true;
    let timer = 0;
    async function read() {
      if (!address || document.hidden) return;
      try {
        const amount = await getTokenBalance(address);
        if (current) setBalance({ address, amount });
      } catch {
        // Keep the last confirmed value during a transient RPC failure.
      } finally {
        if (current && !document.hidden) timer = window.setTimeout(() => void read(), 15_000);
      }
    }
    const visible = () => {
      clearTimeout(timer);
      if (!document.hidden) void read();
    };
    void read();
    document.addEventListener("visibilitychange", visible);
    return () => {
      current = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [address, revision]);
  return balance?.address === address ? balance.amount : undefined;
}

type AppData = {
  trips: TripSnapshot[];
  balance?: bigint;
  locked: bigint;
  ready: bigint;
  totalsReady: boolean;
  loading: boolean;
  unavailable: number;
  remember: (id: bigint, role: Role) => void;
  refresh: () => void;
};

const AppContext = createContext<AppData | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const wallets = useWallets();
  const [browser, setBrowser] = useState(readTrips);
  const [revision, setRevision] = useState(0);
  const [index, setIndex] = useState<Record<string, TripSnapshot>>({});
  const [loading, setLoading] = useState(true);
  const ids = useMemo(() => [...new Set([...seeded, ...Object.keys(browser)])], [browser]);
  const balance = useBalance(wallets.address, revision);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const updated = (event: StorageEvent) => {
      if (event.key === storageKey) setBrowser(readTrips());
    };
    addEventListener("storage", updated);
    return () => removeEventListener("storage", updated);
  }, []);

  useEffect(() => {
    let version = 0;
    let timer = 0;
    async function read(current: number) {
      const snapshots = await Promise.allSettled(ids.map((id) => getTrip(BigInt(id))));
      if (version !== current) return;
      setIndex((previous) => {
        const next = { ...previous };
        for (const result of snapshots) {
          if (result.status === "fulfilled") next[result.value.trip.id.toString()] = result.value;
        }
        return next;
      });
      setLoading(false);
      if (!document.hidden) timer = window.setTimeout(() => void read(current), 8_000);
    }
    function visible() {
      clearTimeout(timer);
      const current = ++version;
      if (!document.hidden) void read(current);
    }
    visible();
    document.addEventListener("visibilitychange", visible);
    return () => {
      version++;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [ids, revision]);

  function remember(id: bigint, role: Role) {
    const key = id.toString();
    setBrowser((previous) => {
      const latest = { ...previous, ...readTrips() };
      if (latest[key] === "created" || latest[key] === role) return previous;
      const next = { ...latest, [key]: role };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // This tab can still use the trip when browser storage is disabled.
      }
      return next;
    });
  }

  const visibleIds = [
    ...seeded,
    ...Object.keys(browser).filter((id) => browser[id] === "created" && !seeded.includes(id)).reverse(),
  ];
  const trips = visibleIds.flatMap((id) => index[id] ? [index[id]] : []);
  let locked = 0n;
  let ready = 0n;
  for (const id of ids) {
    const snapshot = index[id];
    const mine = snapshot?.pledges.find((pledge) => pledge.active && pledge.rider === wallets.address);
    if (!snapshot || !mine) continue;
    if (snapshot.trip.status.tag === "Open") locked += mine.cap;
    else if (!mine.claimed) ready += mine.refund;
  }

  return <AppContext.Provider value={{ trips, balance, locked, ready, totalsReady: ids.every((id) => !!index[id]),
    loading, unavailable: visibleIds.length - trips.length, remember, refresh }}>{children}</AppContext.Provider>;
}

export function useAppData() {
  const value = useContext(AppContext);
  if (!value) throw new Error("App data provider is missing.");
  return value;
}
