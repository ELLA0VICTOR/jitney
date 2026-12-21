import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { jny, short } from "./format";
import { displayError, explorer, tripEvents, type TripEvent } from "./network";
import { Copy, ErrorLine, parseTripId } from "./ui";

const names: Record<string, string> = {
  trip_created: "Trip created", pledged: "Pledge locked", withdrawn: "Pledge withdrawn",
  closed: "Trip closed", claimed: "Refund claimed",
};

function field(key: string, value: unknown) {
  if (typeof value === "bigint") {
    if (["base_share", "cap", "quote", "refund"].includes(key)) return jny(value);
    if (key === "lock_time" || key === "deadline") return new Date(Number(value) * 1_000).toLocaleString();
    return value.toString();
  }
  return String(value);
}

export function Receipts() {
  const { id } = useParams();
  const tripId = parseTripId(id);
  const [events, setEvents] = useState<TripEvent[]>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(async () => {
    if (tripId === undefined) return;
    setLoading(true);
    setError("");
    try {
      setEvents(await tripEvents(tripId));
    } catch (cause) {
      setError(displayError(cause));
    } finally {
      setLoading(false);
    }
  }, [tripId]);
  useEffect(() => { void refresh(); }, [refresh]);

  return <section className="page">
    <Link className="text-link back" to={tripId === undefined ? "/" : `/t/${tripId}`}>
      {tripId === undefined ? "← Jitney" : "← Back to trip"}
    </Link>
    <div className="section-title">
      <h1>Receipts</h1>
      {tripId !== undefined && <button className="button secondary" type="button" disabled={loading} onClick={() => void refresh()}>Refresh</button>}
    </div>
    {tripId === undefined ? <p>This trip could not be found.</p> : <>
      <p className="quiet">Trip <span className="mono">#{tripId.toString()}</span> on Stellar Testnet. RPC keeps limited history. The committed evidence files are the permanent record of the scripted demos.</p>
      {error && <ErrorLine error={error} retry={() => void refresh()} />}
      {loading && <p className="quiet" role="status">Reading events from Testnet…</p>}
      {!loading && events?.length === 0 && <p>No events in the RPC history for this trip.</p>}
      <div className="receipt-list">
        {events?.map((event) => <article key={event.id} className="receipt">
          <div className="receipt-head">
            <h2>{names[event.name] || event.name}</h2>
            <span className="mono quiet">Ledger {event.ledger.toLocaleString("en-US")}</span>
          </div>
          <div className="receipt-hash">
            <a href={`${explorer}/tx/${event.hash}`} target="_blank" rel="noreferrer" title={event.hash} className="mono">
              {short(event.hash, 15, 8)}{" "}
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                <path d="M2 8 8 2M3 2h5v5" stroke="currentColor" />
              </svg>
            </a>
            <Copy value={event.hash} label="transaction hash" abbreviated />
          </div>
          <details>
            <summary>Event data</summary>
            <dl>{Object.entries(event.data).map(([key, value]) => <div key={key}>
              <dt>{key.replaceAll("_", " ")}</dt><dd className="mono">{field(key, value)}</dd>
            </div>)}</dl>
          </details>
        </article>)}
      </div>
    </>}
  </section>;
}
