import { TransactionBuilder } from "@stellar/stellar-sdk";
import type { Pledge } from "@jitney/bindings/jitney";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useWallets } from "./wallets";
import { Button, amount } from "./components";
import { jny, short } from "./format";
import { Icon } from "./icon";
import { useInView } from "./motion";
import { explorer, passphrase, server, tripEvents, writeTrip, type TripEvent, type TripSnapshot } from "./network";
import { SeatStage } from "./seat-stage";
import { RiderIdentity } from "./trip";
import { ActionStatus, ErrorLine, State, useAction } from "./ui";

const alreadyClaimed = "Already claimed. The contract rejected the second claim and nothing moved.";

function useSettlementEvents(id: bigint, revision: number) {
  const [events, setEvents] = useState<TripEvent[]>([]);
  const [closer, setCloser] = useState<{ ledger: number; address?: string }>();
  useEffect(() => {
    let current = true;
    void tripEvents(id).then((history) => {
      if (!current) return;
      setEvents(history);
    }).catch(() => {
      if (current) setEvents([]);
    });
    return () => { current = false; };
  }, [id, revision]);
  const closed = events.find((event) => event.name === "closed");
  useEffect(() => {
    let current = true;
    if (!closed) return;
    setCloser({ ledger: closed.ledger });
    void server.getTransaction(closed.hash).then((transaction) => {
      if (!current || !("envelopeXdr" in transaction)) return;
      const envelope = TransactionBuilder.fromXDR(transaction.envelopeXdr.toXDR("base64"), passphrase);
      const tx = "innerTransaction" in envelope ? envelope.innerTransaction : envelope;
      setCloser({ ledger: closed.ledger, address: tx.operations[0]?.source || tx.source });
    }).catch(() => {});
    return () => { current = false; };
  }, [closed?.hash, closed?.ledger]);
  return { events, closer };
}

export function Settlement({ snapshot, refresh, rows, older }: {
  snapshot: TripSnapshot; refresh: () => Promise<void>; rows: Pledge[]; older: ReactNode;
}) {
  const { trip, pledges } = snapshot;
  const wallets = useWallets();
  const action = useAction();
  const [target, setTarget] = useState<number>();
  const active = pledges.filter((pledge) => pledge.active);
  const locked = active.reduce((total, pledge) => total + pledge.cap, 0n);
  const refunds = active.reduce((total, pledge) => total + pledge.refund, 0n);
  const claimed = active.reduce((total, pledge) => total + (pledge.claimed ? pledge.refund : 0n), 0n);
  const paid = trip.seated ? trip.quote : 0n;
  const left = refunds - claimed;
  const maxShare = active.reduce((max, pledge) => pledge.charge > max ? pledge.charge : max, 0n);
  const { events, closer } = useSettlementEvents(trip.id, active.filter((pledge) => pledge.claimed).length);
  const reconcile = useRef<HTMLDivElement>(null);
  const inView = useInView(reconcile);
  const percent = (value: bigint) => locked ? `${Number(value * 10000n / locked) / 100}%` : "0%";
  const summary = [
    { label: "Locked by riders", value: locked },
    { label: "Paid to operator", value: paid },
    { label: "Back to riders", value: refunds, refund: true },
    ...(left ? [{ label: "Refunds claimed", value: claimed }] : []),
    { label: "Left in contract", value: left },
  ];

  function claim(pledge: Pledge) {
    setTarget(pledge.order);
    void action.run(async (notice) => {
      const signer = await wallets.activeSigner(notice);
      await writeTrip(signer, "claim", { trip_id: trip.id, rider: pledge.rider }, "Claim refund", notice);
      await refresh();
    }, Number(trip.lock_time));
  }

  return <>
    <div className="head">
      <div>
        <div className="status settlement-status">
          <State tone={trip.seated ? "done" : "no"}>{trip.seated ? "Settled" : "Not funded"}</State>
          {closer && <span>{closer.address ? <>Closed by <b title={closer.address}>{short(closer.address)}</b> at ledger </> : "Closed at ledger "}
            <b>{closer.ledger.toLocaleString("en-US")}</b></span>}
        </div>
        <h1 className="result">{trip.seated ? `${trip.seated} seated at ${jny(maxShare)}.` : "Not enough to fund the trip."}</h1>
        <p className="result-sub">{trip.seated ? `Operator paid ${amount(paid)}. ${jny(refunds)} allocated to riders.`
          : `No group could split ${amount(trip.quote)} within everyone's max. Everyone takes their full pledge back.`}</p>
      </div>
      <div className="head-a"><Button to={`/t/${trip.id}/receipts`} tone="g" small>Receipts</Button></div>
    </div>
    <div className="grid">
      <div>
        <div className="sbox"><SeatStage quote={trip.quote} capacity={trip.capacity} settled riders={pledges.map((pledge) => ({
          cap: pledge.cap, present: pledge.active, isMe: pledge.rider === wallets.address, id: pledge.order,
        }))} /></div>
        <div className={`recon${inView ? " in" : ""}`} ref={reconcile}>
          <div className="recon-bar" aria-hidden="true"><i style={{ width: percent(paid) }} /><u style={{ width: percent(refunds) }} /></div>
          <div className="recon-k">
            <span className="a">Paid to operator <b>{amount(paid)}</b></span><span className="b">Back to riders <b>{amount(refunds)}</b></span>
            <span>Locked <b>{amount(locked)}</b></span><span>Left in contract <b>{amount(left)}</b></span>
          </div>
        </div>
        <div className="sec-t"><h2>Claims</h2><span>Any wallet can trigger a claim. The money only goes to the rider.</span></div>
        <table className="tbl claims"><thead><tr><th>Rider</th><th className="r">Max</th><th className="r">Paid</th><th className="r">Back</th><th className="r">Claim</th></tr></thead>
          <tbody>{rows.map((pledge) => {
            const receipt = events.find((event) => event.name === "claimed" && event.data.rider === pledge.rider);
            const wentWrong = target === pledge.order && action.error;
            return <Fragment key={pledge.order}>
              <tr>
                <td><RiderIdentity pledge={pledge} /></td><td className="r num">{amount(pledge.cap)}</td>
                <td className="r num">{amount(pledge.charge)}</td><td className={`r num${pledge.refund > 0n ? " g" : ""}`}>{amount(pledge.refund)}</td>
                <td className="r">
                  {!pledge.active ? <span className="claimed">Withdrawn</span> : !pledge.refund ? <span className="claimed">Nothing to claim</span>
                    : pledge.claimed ? <div className="claim-ops">
                      <span className="claimed"><Icon name="check" />Claimed
                        {receipt && <a className="mono" href={`${explorer}/tx/${receipt.hash}`} title={receipt.hash} target="_blank" rel="noreferrer">{short(receipt.hash, 4, 4)}</a>}
                      </span>
                      <button className="linkish" type="button" disabled={action.busy} onClick={() => claim(pledge)}
                        aria-label={`Claim again for rider ${pledge.order + 1}`}>Claim again</button>
                    </div> : <Button small disabled={action.busy} onClick={() => claim(pledge)}
                      aria-label={`Claim refund for rider ${pledge.order + 1}`}>Claim {amount(pledge.refund)}</Button>}
                </td>
              </tr>
              {wentWrong && <tr><td className="claim-error" colSpan={5}><ErrorLine error={action.errorCode === 15 ? alreadyClaimed : action.error}
                retry={action.errorCode ? undefined : action.retry} /></td></tr>}
            </Fragment>;
          })}</tbody>
        </table>
        {older}
        <ActionStatus action={action} showError={false} />
      </div>
      <aside className="side"><div className="card">
        <h3>Where the money went</h3><p className="lead">Totals reconcile to the smallest unit of JNY.</p>
        <table className="tbl"><tbody>{summary.map(({ label, value, refund }) => <tr key={label}>
          <td>{label === "Left in contract" ? <b>{label}</b> : label}</td>
          <td className={`r num${refund ? " g" : ""}`}>{label === "Left in contract" ? <b>{amount(value)}</b> : amount(value)}</td>
        </tr>)}</tbody></table>
        {locked !== paid + refunds && <p className="note">Settlement balances are refreshing.</p>}
      </div></aside>
    </div>
  </>;
}
