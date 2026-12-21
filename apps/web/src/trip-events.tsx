import { useCallback, useEffect, useRef, useState } from "react";
import { amount } from "./components";
import { short } from "./format";
import { Icon } from "./icon";
import { displayError, explorer, tripEvents, type TripEvent } from "./network";

export function useTripEvents(id: bigint | undefined, revision?: string) {
  const [result, setResult] = useState<{ id: bigint; events: TripEvent[] }>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    if (id === undefined) return;
    const current = ++version.current;
    setLoading(true);
    setError("");
    try {
      const events = await tripEvents(id);
      if (current === version.current) setResult({ id, events });
    } catch (cause) {
      if (current === version.current) setError(displayError(cause));
    } finally {
      if (current === version.current) setLoading(false);
    }
  }, [id]);
  useEffect(() => {
    void refresh();
    return () => { version.current++; };
  }, [refresh, revision]);
  return { events: result?.id === id ? result?.events : undefined, error, loading, refresh };
}

export function TxLink({ hash }: { hash: string }) {
  return <a className="ext" href={`${explorer}/tx/${hash}`} target="_blank" rel="noreferrer" title={hash}>
    {short(hash, 5, 4)}<Icon name="up" />
  </a>;
}

export function eventSummary(event: TripEvent, quote?: bigint, nameOf: (address: string) => string = short): [string, string] {
  const { data } = event;
  const rider = typeof data.rider === "string" ? nameOf(data.rider) : "Rider";
  const order = typeof data.order === "number" && rider === short(String(data.rider)) ? `Rider ${data.order + 1}` : rider;
  switch (event.name) {
    case "trip_created":
      return ["Trip posted", typeof data.quote === "bigint" ? `${amount(data.quote)} JNY for ${data.capacity} seats` : ""];
    case "pledged":
      return [typeof data.cap === "bigint" ? `${order} locked ${amount(data.cap)}` : "Pledge locked", ""];
    case "withdrawn":
      return [typeof data.cap === "bigint" ? `${order} took back ${amount(data.cap)}` : "Pledge returned", ""];
    case "closed": {
      if (!data.seated) return ["Trip settled", "No seats filled. Riders can claim their full pledges."];
      if (typeof data.base_share !== "bigint") return ["Trip settled", `${data.seated} seated`];
      const share = data.base_share + (data.remainder ? 1n : 0n);
      return ["Trip settled", `${data.seated} seated at ${amount(share)}${quote === undefined ? "" : `, driver paid ${amount(quote)}`}`];
    }
    case "claimed":
      return [typeof data.refund === "bigint" ? `${rider} got ${amount(data.refund)} back` : "Refund claimed", ""];
    default:
      return ["Trip activity", ""];
  }
}
