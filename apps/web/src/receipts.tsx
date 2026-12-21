import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button, amount } from "./components";
import { jny, short } from "./format";
import { Icon } from "./icon";
import { displayError, explorer, tripEvents, type TripEvent } from "./network";
import { Crumb, ErrorLine, PageHead, parseTripId } from "./ui";

function field(key: string, value: unknown) {
  if (typeof value === "bigint") {
    if (["base_share", "cap", "quote", "refund"].includes(key)) return jny(value);
    if (key === "lock_time" || key === "deadline") return new Date(Number(value) * 1_000).toLocaleString();
    return value.toString();
  }
  return String(value);
}

function describe(event: TripEvent, quote?: bigint) {
  const { data } = event;
  const rider = typeof data.rider === "string" ? short(data.rider) : "Rider";
  const order = typeof data.order === "number" ? `Rider ${data.order + 1}` : rider;
  switch (event.name) {
    case "trip_created":
      return typeof data.quote === "bigint" ? `Organizer posted a ${jny(data.quote)} quote for ${data.capacity} seats` : "Trip created";
    case "pledged":
      return typeof data.cap === "bigint" ? `${order} locked ${amount(data.cap)}` : "Pledge locked";
    case "withdrawn":
      return typeof data.cap === "bigint" ? `${order} withdrew ${amount(data.cap)}` : "Pledge withdrawn";
    case "closed": {
      if (!data.seated) return "No seats filled. Riders can claim their full pledges.";
      if (typeof data.base_share !== "bigint") return `${data.seated} seated`;
      const share = data.base_share + (data.remainder ? 1n : 0n);
      return `${data.seated} seated at ${amount(share)}${quote === undefined ? "" : `, operator paid ${amount(quote)}`}`;
    }
    case "claimed":
      return typeof data.refund === "bigint" ? `${rider} got ${amount(data.refund)} back` : "Refund claimed";
    default:
      return "Contract event";
  }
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
  const quote = events?.find((event) => event.name === "trip_created")?.data.quote;

  return <section className="view on" aria-label="Receipts">
    <Crumb><Link to={tripId === undefined ? "/app" : `/t/${tripId}`}>{tripId === undefined ? "Trips" : `Trip ${tripId}`}</Link>
      <span aria-hidden="true">/</span><span>Receipts</span></Crumb>
    <PageHead title="Receipts" actions={tripId !== undefined && <Button small tone="g" disabled={loading} onClick={() => void refresh()}>Refresh</Button>}>
      {tripId !== undefined && <span>Every contract event for trip {tripId.toString()}, decoded from Soroban RPC.</span>}
    </PageHead>
    {tripId === undefined ? <p className="note">This trip could not be found.</p> : <>
      <p className="note">RPC keeps a limited window of event history. The evidence file in the repository is the permanent record of every demo run.</p>
      {error && <ErrorLine error={error} retry={() => void refresh()} />}
      {loading && <p className="note" role="status">Reading events from Testnet…</p>}
      {!loading && events?.length === 0 && <p className="note">No events in the RPC history for this trip.</p>}
      {!!events?.length && <table className="tbl event-table">
        <thead><tr><th>Event</th><th>What happened</th><th className="r hide-s">Ledger</th><th className="r">Transaction</th></tr></thead>
        <tbody>{events.map((event) => <tr key={event.id}>
          <td className="ev">{event.name}</td>
          <td><details>
            <summary>{describe(event, typeof quote === "bigint" ? quote : undefined)}</summary>
            <dl>{Object.entries(event.data).map(([key, value]) => <div key={key}>
              <dt>{key.replaceAll("_", " ")}</dt><dd className="mono">{field(key, value)}</dd>
            </div>)}</dl>
          </details></td>
          <td className="r num hide-s">{event.ledger.toLocaleString("en-US")}</td>
          <td className="r"><a className="ext" href={`${explorer}/tx/${event.hash}`} target="_blank" rel="noreferrer" title={event.hash}>
            {short(event.hash, 5, 4)}<Icon name="up" />
          </a></td>
        </tr>)}</tbody>
      </table>}
    </>}
  </section>;
}
