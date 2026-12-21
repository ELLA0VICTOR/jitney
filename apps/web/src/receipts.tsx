import { useParams } from "react-router-dom";
import { Button } from "./components";
import { jny } from "./format";
import { Icon } from "./icon";
import { eventSummary, TxLink, useTripEvents } from "./trip-events";
import { ErrorLine, parseTripId } from "./ui";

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
  const { events, error, loading, refresh } = useTripEvents(tripId);
  const created = events?.find((event) => event.name === "trip_created");
  const quote = typeof created?.data.quote === "bigint" ? created.data.quote : undefined;
  const title = typeof created?.data.title === "string" && created.data.title ? created.data.title : tripId ? `trip ${tripId}` : "";

  return <section className="view on" aria-label="Receipts">
    <div className="head"><div><h1>Receipts</h1>
      <p className="meta">{title ? `Every event for ${title}, each with its Testnet transaction.` : "Pick a trip to see what happened."}</p>
    </div><div className="head-a">
      {tripId !== undefined && <Button small tone="g" disabled={loading} onClick={() => void refresh()}>Refresh</Button>}
      <Button small to={tripId === undefined ? "/app" : `/t/${tripId}`}><Icon name="left" />{tripId === undefined ? "Back to trips" : "Back to trip"}</Button>
    </div></div>
    {tripId !== undefined && <section className="card" aria-label="Testnet event history">
      {error && <ErrorLine error={error} retry={() => void refresh()} />}
      {loading && <p className="meta" role="status">Reading events from Testnet…</p>}
      {!!events?.length && <table className="tbl receipt-table">
        <thead><tr><th>Event</th><th>What happened</th><th className="hs">Ledger</th><th className="r">Transaction</th></tr></thead>
        <tbody>{events.map((event) => {
          const [summary, detail] = eventSummary(event, quote);
          return <tr key={event.id}>
            <td className="m">{event.name}</td>
            <td><details>
              <summary>{detail || summary}</summary>
              <dl>{Object.entries(event.data).map(([key, value]) => <div key={key}>
                <dt>{key.replaceAll("_", " ")}</dt><dd className="mono">{field(key, value)}</dd>
              </div>)}</dl>
            </details></td>
            <td className="m hs">{event.ledger.toLocaleString("en-US")}</td>
            <td className="r"><TxLink hash={event.hash} /></td>
          </tr>;
        })}</tbody>
      </table>}
      {!loading && events?.length === 0 && <p className="meta">No events in the RPC history for this trip.</p>}
      <p className="fine">RPC keeps a limited window of history. The committed evidence in the repository is the permanent record of every demo run.</p>
    </section>}
  </section>;
}
