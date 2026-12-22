import { ceilShare, select } from "@jitney/core";
import type { Pledge } from "@jitney/bindings/jitney";
import { useState } from "react";
import { useAppData } from "./app-data";
import { Button, amount } from "./components";
import { clockTime, jny, parseJny } from "./format";
import { Icon } from "./icon";
import { unit } from "./landing-example";
import { writeTrip, type TransactionNotice, type TripEvent, type TripSnapshot } from "./network";
import { TxLink } from "./trip-events";
import { AmountInput, ErrorLine, TimeRemaining, useAction } from "./ui";
import { useWallets } from "./wallets";

export const alreadyClaimed = "Already claimed. The contract rejected the second claim and nothing moved.";

function Outcome({ quote, capacity, caps, cap }: { quote: bigint; capacity: number; caps: bigint[]; cap: bigint | null }) {
  if (!cap || cap > quote) return <div className="out wait"><small>If you join</small>Enter a max above zero and up to the total price.</div>;
  if (caps.length >= capacity * 2) return <div className="out wait"><small>If you join</small>The waitlist is full. You can join if someone takes their money back.</div>;
  const before = select(quote, caps, capacity);
  const after = select(quote, [...caps, cap], capacity);
  const newSeat = after.seated.includes(caps.length);
  const charge = after.charges[caps.length];
  const refund = cap - charge;
  const price = after.seated.length ? ceilShare(quote, after.seated.length) : 0n;
  const savings = before.seated.flatMap((index) => after.seated.includes(index) && before.charges[index] > after.charges[index]
    ? [before.charges[index] - after.charges[index]] : []);
  const uniformSavings = savings.length === before.seated.length && savings.every((value) => value === savings[0]);

  return <div className={`out${newSeat ? "" : " wait"}`} aria-live="polite">
    <small>If you join with {amount(cap)}</small>
    {newSeat ? <>
      <b>{after.seated.length} seat{after.seated.length === 1 ? "" : "s"} at {jny(price)} each.</b>{" "}
      {savings.length > 0 && (uniformSavings ? <>That's {jny(savings[0])} less for each rider already seated. </> : <>Some already seated riders pay less. </>)}
      {refund ? <>You get {jny(refund)} back.</> : "Your whole pledge pays your seat."}
    </> : <>You'd wait. {price > 0n ? `${after.seated.length} stay seated at ${jny(price)} each.` : "There still aren't enough riders to split the total."} If no seat opens, you get all {jny(cap)} back.</>}
  </div>;
}

type Kind = "pledged" | "withdrawn" | "closed" | "claimed";

function Transaction({ hash, prefix = "Transaction" }: { hash?: string; prefix?: string }) {
  return hash ? <p className="tx">{prefix} <TxLink hash={hash} /></p> : null;
}

export function TripAction({ snapshot, mine, isUnfundedDemo, demoRefund, caps, capStart, phase, events, refresh, selectedCharge, share, timestamp }: {
  snapshot: TripSnapshot; mine?: Pledge; caps: bigint[]; capStart?: string;
  isUnfundedDemo: boolean; demoRefund?: Pledge;
  phase: "open" | "closing" | "settled"; events?: TripEvent[]; refresh: () => Promise<void>; selectedCharge: bigint;
  share: () => void; timestamp: number;
}) {
  const { trip, ledger, preview } = snapshot;
  const data = useAppData();
  const wallets = useWallets();
  const action = useAction();
  const [capInput, setCapInput] = useState(() => capStart ?? amount(ceilShare(trip.quote, trip.capacity)));
  const [receipts, setReceipts] = useState<Partial<Record<Kind, { hash: string; rider: string }>>>({});
  const [at, setAt] = useState<{ kind: Kind; address: string }>();
  const [demoClaimed, setDemoClaimed] = useState<bigint>();
  const lockAt = Number(trip.lock_time);
  const closeAt = Number(trip.deadline);
  const cap = parseJny(capInput);
  const validCap = cap !== null && cap <= trip.quote;
  const activeAction = at?.address === wallets.address ? at.kind : undefined;
  const error = activeAction && action.error
    ? action.errorCode === 15 && activeAction === "claimed" ? alreadyClaimed : action.error
    : "";
  const label = (name: string, busy: string) => {
    if (!action.busy) return name;
    return action.phase === "signing" && wallets.active === "Connected wallet" ? "Confirm in your wallet..." : busy;
  };

  function tx(kind: Kind, work: (notice: TransactionNotice) => Promise<unknown>) {
    setAt({ kind, address: wallets.address });
    void action.run(async (notice) => {
      await work((hash, description, status) => {
        notice(hash, description, status);
        if (hash && status?.phase === "confirmed") {
          setReceipts((previous) => ({ ...previous, [kind]: { hash, rider: wallets.address } }));
        }
      });
      if (kind === "pledged") data.remember(trip.id, "joined");
      await refresh();
      data.refresh();
    }, lockAt);
  }
  function hashFor(kind: Kind) {
    const receipt = receipts[kind];
    if (receipt?.rider === wallets.address) return receipt.hash;
    return events?.slice().reverse().find((event) => event.name === kind && event.data.rider === wallets.address)?.hash;
  }

  function claim(pledge: Pledge) {
    tx("claimed", async (notice) => {
      const signer = await wallets.activeSigner(notice);
      await writeTrip(signer, "claim", { trip_id: trip.id, rider: pledge.rider }, "Claiming", notice);
      if (pledge.rider !== wallets.address) setDemoClaimed(pledge.refund);
    });
  }

  let content;
  if (phase === "open" && !mine) {
    const amounts = [...new Set([0, 1, 2].map((offset) => ceilShare(trip.quote, Math.max(1, trip.capacity - offset))))];
    content = <form onSubmit={(event) => {
      event.preventDefault();
      if (!validCap || preview.full) return;
      tx("pledged", async (notice) => {
        const rider = await wallets.activeSigner(notice);
        await writeTrip(rider, "join", { trip_id: trip.id, rider: rider.address, cap }, "Locking", notice);
      });
    }}>
      <h2>Join this trip</h2>
      <p className="lead">Lock the most you'd pay for a seat. You only pay the group's share.</p>
      <div className="act-grid">
        <div className="fld">
          <label htmlFor="j-cap">Your max</label>
          <AmountInput id="j-cap" value={capInput} label="Your max in JNY" suffix="JNY" required onChange={setCapInput}
            stepLabels={["Lower max", "Raise max"]} onStep={(direction) => {
              const value = (cap ?? 0n) + BigInt(direction) * unit;
              const minimum = trip.quote < unit ? trip.quote : unit;
              setCapInput(amount(value < minimum ? minimum : value > trip.quote ? trip.quote : value));
            }} />
          <div className="quick">{amounts.map((value) => <button type="button" key={value.toString()}
            onClick={() => setCapInput(amount(value))}>{amount(value)}</button>)}</div>
        </div>
        <Outcome quote={trip.quote} capacity={trip.capacity} caps={caps} cap={cap} />
      </div>
      <Button className="action-main" wide type="submit" disabled={!validCap || action.busy || preview.full}>
        {label(validCap ? `Lock ${jny(cap)}` : "Lock JNY", "Locking...")}
      </Button>
      <p className="fine">You can take it back until {clockTime(lockAt)}. Joining as {wallets.active}
        {data.balance === undefined ? "." : `, balance ${jny(data.balance)}.`}</p>
      {hashFor("withdrawn") && activeAction === "withdrawn" && !action.busy && <Transaction prefix="Money returned." hash={hashFor("withdrawn")} />}
    </form>;
  } else if (phase === "open" && mine) {
    content = <>
      <div className="done-line"><Icon name="check" /><div>
        <h2>You're in with up to {jny(mine.cap)}</h2>
        <p className="lead compact">{selectedCharge ? `You have a seat at ${jny(selectedCharge)} right now. The price can fall if more riders join.`
          : "You are waiting for a seat. If none opens, you get it all back."}</p>
        <Transaction prefix="Confirmed. Transaction" hash={hashFor("pledged")} />
      </div></div>
      <div className="row-a">
        <Button small disabled={action.busy} onClick={() => tx("withdrawn", async (notice) => {
          const rider = await wallets.activeSigner(notice);
          await writeTrip(rider, "withdraw", { trip_id: trip.id, rider: rider.address }, "Taking back", notice);
        })}><Icon name="back" size={15} />{label("Take my money back", "Taking back...")}</Button>
        <Button small tone="g" onClick={share}><Icon name="copy" size={15} />Share the link</Button>
      </div>
      <p className="fine act-status">{timestamp < closeAt
        ? <>Settlement opens in <TimeRemaining deadline={trip.deadline} now={timestamp} />.</>
        : "Waiting for Testnet to confirm the deadline…"}</p>
    </>;
  } else if (phase === "closing") {
    const canSettle = ledger.timestamp >= closeAt;
    content = <>
      <h2>Settle this trip</h2>
      <p className="lead">{canSettle ? "Joining has closed. Anyone can settle it. If the trip funds, the driver gets paid. Riders can then claim any refunds."
        : `Joining has closed. Anyone can settle the trip at ${clockTime(closeAt)}.`}</p>
      <Button wide disabled={!canSettle || action.busy} onClick={() => tx("closed", async (notice) => {
        const signer = await wallets.activeSigner(notice);
        await writeTrip(signer, "close", { trip_id: trip.id }, "Settling", notice);
      })}>{label("Settle the trip", "Settling...")}</Button>
    </>;
  } else if (isUnfundedDemo && !mine) {
    content = <>
      <h2>{demoClaimed === undefined ? "Full refunds" : `Returned ${jny(demoClaimed)} to the rider`}</h2>
      {demoClaimed !== undefined && <Transaction hash={receipts.claimed?.hash} />}
      {demoRefund ? <>
        <p className="lead">The trip did not fill. You can return the full {jny(demoRefund.refund)} pledge to its original rider.</p>
        <Button wide disabled={action.busy} onClick={() => claim(demoRefund)}>
          {label("Return full pledge", "Returning pledge…")}
        </Button>
      </> : <p className="lead compact">All pledges have been returned. Open Receipts to see the transfers.</p>}
    </>;
  } else if (!mine) {
    content = <><h2>{trip.seated ? "Settled" : "Not funded"}</h2><p className="lead compact">{wallets.active} didn't pledge on this trip.</p></>;
  } else if (!mine.refund) {
    content = <div className="done-line"><Icon name="check" /><div><h2>Your whole {jny(mine.cap)} paid your seat</h2>
      <p className="lead compact">There's nothing to claim.</p></div></div>;
  } else if (mine.claimed) {
    content = <>
      <div className="done-line"><Icon name="check" /><div>
        <h2>{jny(mine.refund)} is back in your wallet</h2><Transaction hash={hashFor("claimed")} />
      </div></div>
      <div className="row-a"><button className="link" type="button" disabled={action.busy}
        onClick={() => claim(mine)}>{label("Try claiming again", "Checking...")}</button></div>
    </>;
  } else {
    content = <>
      <h2>You get {jny(mine.refund)} back</h2>
      <p className="lead">{mine.seated ? `You locked ${jny(mine.cap)} and your seat cost ${jny(mine.charge)}.`
        : `Your full ${jny(mine.cap)} pledge comes back.`}</p>
      <Button wide disabled={action.busy} onClick={() => claim(mine)}>{label(`Claim ${jny(mine.refund)}`, "Claiming...")}</Button>
    </>;
  }

  return <section className="card act" aria-label="Trip action" aria-busy={action.busy} data-action-state={
    phase === "settled" ? !mine ? "no-pledge" : !mine.refund ? "nothing" : mine.claimed ? "claimed" : "claim"
      : phase === "closing" ? "closing" : mine ? "joined" : "join"
  }>
    {content}
    {phase === "settled" && receipts.closed && activeAction === "closed" && <Transaction prefix="Trip settled." hash={receipts.closed.hash} />}
    {error && <ErrorLine error={error} retry={action.errorCode ? undefined : action.retry} />}
  </section>;
}
