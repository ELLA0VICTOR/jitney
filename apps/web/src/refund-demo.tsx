import { rpc, scValToNative } from "@stellar/stellar-sdk";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppData } from "./app-data";
import { Button } from "./components";
import { Icon } from "./icon";
import { getTrip, jitneyId, ledgerNow, server, tokenId, writeTrip, type TransactionNotice } from "./network";
import { ErrorLine, parseTripId, useAction } from "./ui";
import { useWallets } from "./wallets";

export function RefundDemo() {
  const wallets = useWallets();
  const data = useAppData();
  const navigate = useNavigate();
  const action = useAction();
  const [message, setMessage] = useState("");
  const progress = useRef<string>(undefined);
  const key = `jitney.refund.${jitneyId}.${wallets.demoAddress("Organizer")}`;

  function save(value: string) {
    progress.current = value;
    try {
      localStorage.setItem(key, value);
    } catch {
      // The current tab can still finish a demo when storage is unavailable.
    }
  }

  async function start(notice: TransactionNotice) {
    setMessage("Checking your refund trip on Testnet…");
    let saved = progress.current;
    try {
      saved = localStorage.getItem(key) ?? saved;
    } catch {
      // Use the most recent transaction or trip from this tab.
    }
    let tripId = parseTripId(saved);
    const pending = saved?.match(/^([a-f0-9]{64}):(\d{13})$/);
    if (pending) {
      setMessage("Waiting for Testnet to confirm your refund trip…");
      const result = await server.pollTransaction(pending[1], { attempts: 8, sleepStrategy: () => 1_500 });
      if (result.status === rpc.Api.GetTransactionStatus.SUCCESS && result.returnValue) {
        tripId = BigInt(scValToNative(result.returnValue));
        save(tripId.toString());
        data.remember(tripId, "created");
      } else if (result.status === rpc.Api.GetTransactionStatus.NOT_FOUND && Date.now() - Number(pending[2]) < 100_000) {
        throw new Error("Testnet is still checking your trip. Select Retry to check again.");
      }
    }
    const snapshot = tripId === undefined ? undefined : await getTrip(tripId);
    const pledged = new Set(snapshot?.pledges.filter((pledge) => pledge.active).map((pledge) => pledge.rider));
    const hasPledge = pledged.has(wallets.demoAddress("Rider 1"));
    const canAddPledge = snapshot?.trip.status.tag === "Open" && snapshot.ledger.timestamp + 8 < Number(snapshot.trip.lock_time);
    if (!hasPledge && !canAddPledge) tripId = undefined;

    if (!hasPledge || (canAddPledge && !pledged.has(wallets.demoAddress("Rider 2")))) {
      setMessage("Funding demo wallets with Testnet XLM and JNY…");
      const fundingNotice: TransactionNotice = (hash, label, status) => {
        if (label.startsWith("The Testnet fee service")) setMessage(label);
        notice(hash, label, status);
      };
      const funded = await Promise.allSettled([
        wallets.ensure("Organizer", fundingNotice), wallets.ensure("Rider 1", fundingNotice), wallets.ensure("Rider 2", fundingNotice),
      ]);
      const [organizer, rider1, rider2] = funded.map((result) => {
        if (result.status === "rejected") throw result.reason;
        return result.value;
      });

      if (tripId === undefined) {
        setMessage("Opening your refund trip on Stellar Testnet…");
        const { timestamp } = await ledgerNow();
        const deadline = BigInt(timestamp + 40);
        tripId = BigInt(await writeTrip(organizer, "create_trip", {
          organizer: organizer.address, operator: wallets.demoAddress("Operator"), token: tokenId,
          quote: 600_000_000n, capacity: 5, lock_time: deadline, deadline, title: "Your refund trip",
        }, "Creating refund trip", (hash, label, status) => {
          if (hash && status?.phase === "submitted") save(`${hash}:${Date.now()}`);
          notice(hash, label, status);
        }));
        save(tripId.toString());
        data.remember(tripId, "created");
      }

      const trip_id = tripId;
      const pledges = [[rider1, 80_000_000n], [rider2, 70_000_000n]] as const;
      for (const [index, [rider, cap]] of pledges.entries()) {
        if (trip_id === snapshot?.trip.id && pledged.has(rider.address)) continue;
        setMessage(`Adding refund demo pledge ${index + 1} of ${pledges.length}…`);
        await writeTrip(rider, "join", { trip_id, rider: rider.address, cap }, "Locking a demo pledge", notice);
      }
    }

    if (tripId === undefined) throw new Error("The refund trip could not be opened. Select Retry to try again.");
    wallets.select("Rider 1");
    data.refresh();
    navigate(`/t/${tripId}`);
  }

  function run() {
    void action.run(async (notice) => {
      setMessage("Opening your browser's refund demo…");
      if (navigator.locks) await navigator.locks.request(key, () => start(notice));
      else await start(notice);
    });
  }

  return <>
    <p>We lock 8 JNY for you. The trip needs 60 JNY and the demo pledges fall short, so you can claim all 8 back after it closes.</p>
    <Button small disabled={action.busy} onClick={run}>Try a full refund<Icon name="arrow" size={15} /></Button>
    {action.busy && <p className="meta" role="status">{message}</p>}
    {action.error && <ErrorLine error={action.error} retry={action.retry} />}
  </>;
}
