import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { rpc } from "@stellar/stellar-sdk";
import { deploy } from "./deploy.mjs";
import {
  address, amount, chainTime, checkTestnet, fundedAccount, invoke, jny, makeTrip,
  read, readDeployment, simulate, submit, tripId, waitUntil, writeJson,
} from "./testnet.mjs";

const cases = [
  {
    title: "Trip A", fare: 60, capacity: 5, caps: [20, 20, 20, 12, 12],
    charges: [12, 12, 12, 12, 12], previews: { 3: [3, 20], 4: [3, 20, 12, 5], 5: [5, 12] },
  },
  {
    title: "Trip B", fare: 60, capacity: 5, caps: [20, 20, 12],
    charges: [0, 0, 0], previews: { 3: [0, 0] },
  },
  {
    title: "Trip C", fare: 30, capacity: 3, caps: [4, 4, 4, 10, 10, 10],
    charges: [0, 0, 0, 10, 10, 10], previews: { 6: [3, 10] },
  },
];

async function assertRejected(key, operation, code, label, evidence) {
  const result = await simulate(key, operation);
  assert(rpc.Api.isSimulationError(result), `${label} should fail Testnet simulation`);
  assert.match(result.error, new RegExp(`(?:Contract,\\s*#${code}\\b|contract error:\\s*#${code}\\b)`, "i"));
  evidence.push({ label, stage: "Testnet simulation", contractError: code, ledger: result.latestLedger });
}

async function runTrip(config, actors, scenario, evidence) {
  const { organizer, operator } = actors;
  const riders = actors.riders.slice(0, scenario.caps.length);
  const { title, fare, capacity, caps, charges, previews } = scenario;
  const transactions = evidence.transactions;
  const call = (method, ...args) => invoke(config.jitney.id, method, ...args);
  const readJitney = (method, ...args) => read(null, config.jitney.id, method, ...args);
  const balance = (who) => read(null, config.token.id, "balance", address(who));
  const balances = () => Promise.all([operator, config.jitney.id, ...riders].map(balance));
  const before = await balances();
  const lockTime = await chainTime() + Math.max(60, 13 * riders.length);
  const deadline = lockTime + 5;
  const quote = jny(fare);
  const id = await makeTrip(organizer, operator, config, {
    title, lockTime, deadline, quote, capacity,
  }, transactions);
  const arg = tripId(id);
  const trip = { title, id, quote, capacity, lockTime, deadline, before, previews: [] };
  evidence.trips.push(trip);

  for (const [index, rider] of riders.entries()) {
    await submit(rider, call("join", arg, address(rider), amount(jny(caps[index]))),
      `${title}: Rider ${index + 1} join`, transactions);
    const expected = previews[index + 1];
    if (expected) {
      const preview = await readJitney("preview", arg);
      const [count, share, nextCap, unlocked] = expected;
      assert.equal(preview.seated_if_closed_now, count);
      assert.equal(preview.max_share_if_closed_now, jny(share));
      if (nextCap !== undefined) {
        assert.equal(preview.unlock_cap, jny(nextCap));
        assert.equal(preview.unlock_seated, unlocked);
      }
      trip.previews.push(preview);
      console.log(`${title} · ${index + 1} pledges · ${count} would seat at ${share} JNY`);
    }
  }
  const [sharedEscrowAfterJoin, ...lockedBalances] = await Promise.all(
    [config.jitney.id, ...riders].map(balance),
  );
  const debits = before.slice(2).map((initial, index) => initial - lockedBalances[index]);
  assert.deepEqual(debits, caps.map(jny), `${title}: actual amounts locked`);
  const locked = debits.reduce((sum, debit) => sum + debit, 0n);

  console.log(`${title} · #${id} · waiting for the deadline`);
  await waitUntil(deadline);
  await submit(riders[0], call("close", arg), `${title}: close`, transactions);
  const state = await readJitney("get_trip", arg);
  const pledges = await readJitney("get_pledges", arg);
  const seated = charges.filter((charge) => charge > 0).length;
  const operatorPaid = seated ? quote : 0n;
  assert.equal(state.seated, seated, `${title}: seated count`);
  assert.deepEqual(state.status, ["Closed"], `${title}: closed status`);
  assert.equal(await balance(operator) - before[0], operatorPaid, `${title}: operator balance`);

  const refunds = caps.map((cap, index) => jny(cap - charges[index]));
  for (const [index, rider] of riders.entries()) {
    const pledge = pledges[index];
    assert.equal(pledge.rider, rider.publicKey());
    assert.equal(pledge.seated, charges[index] > 0);
    assert.equal(pledge.charge, jny(charges[index]));
    assert.equal(pledge.refund, refunds[index]);
    const operation = call("claim", arg, address(rider));
    if (refunds[index] > 0n) {
      await submit(organizer, operation, `${title}: Rider ${index + 1} claim`, transactions);
    } else {
      await assertRejected(organizer, operation, 14, `${title}: Rider ${index + 1} NothingToClaim`, evidence.rejections);
    }
    if (title === "Trip A" && index === 0) {
      const afterFirstClaim = await balances();
      await assertRejected(organizer, operation, 15, "Trip A: Rider 1 AlreadyClaimed", evidence.rejections);
      const [operatorBalance, , ...riderBalances] = await balances();
      assert.deepEqual([operatorBalance, ...riderBalances],
        [afterFirstClaim[0], ...afterFirstClaim.slice(2)], "a duplicate claim must leave balances unchanged");
    }
  }

  const after = await balances();
  // The contract's token balance is shared by all trips. Reconcile this trip
  // from its fresh wallets so other Testnet activity can run concurrently.
  assert.deepEqual([after[0], ...after.slice(2)], [
    before[0] + operatorPaid,
    ...charges.map((charge, index) => before[index + 2] - jny(charge)),
  ]);
  const refunded = after.slice(2).reduce((sum, final, index) => sum + final - lockedBalances[index], 0n);
  const finalPledges = await readJitney("get_pledges", arg);
  for (const [index, pledge] of finalPledges.entries()) {
    assert.equal(pledge.claimed, refunds[index] > 0n);
  }
  assert.equal(locked, operatorPaid + refunded, `${title}: escrow reconciliation`);
  Object.assign(trip, { seated, locked, operatorPaid, refunded, pledges: finalPledges, sharedEscrowAfterJoin, after });
  const labels = ["Operator", "Shared escrow", ...riders.map((_, index) => `Rider ${index + 1}`)];
  console.table(labels.map((account, index) => ({
    account, before: before[index].toString(), after: after[index].toString(),
  })));
  console.log(`${title} · ${seated} seated · ${operatorPaid / jny(1)} JNY paid · ${refunded / jny(1)} JNY refunded`);
}

export async function demo() {
  await checkTestnet();
  const config = await readDeployment().catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return deploy();
  });
  const timestamp = new Date().toISOString();
  const evidence = {
    timestamp, network: config.network, contracts: { jitney: config.jitney, token: config.token },
    deploymentTransactions: config.transactions, transactions: [],
    rejections: [], trips: [], status: "failed",
  };
  const file = fileURLToPath(new URL(
    `../evidence/testnet-run-${timestamp.replace(/[:.]/g, "-")}.json`, import.meta.url,
  ));
  try {
    const labels = ["Organizer", "Operator", ...Array.from({ length: 6 }, (_, index) => `Rider ${index + 1}`)];
    const wallets = [];
    for (const label of labels) wallets.push(await fundedAccount(label, evidence.transactions));
    const [organizer, operator, ...riders] = wallets;
    await Promise.all(riders.map((rider, index) => submit(
      rider, invoke(config.token.id, "faucet", address(rider)),
      `Rider ${index + 1}: JNY faucet`, evidence.transactions,
    )));
    for (const scenario of cases) await runTrip(config, { organizer, operator, riders }, scenario, evidence);
    evidence.status = "passed";
  } catch (error) {
    evidence.failure = error.message;
    throw error;
  } finally {
    await writeJson(file, evidence);
    console.log(`Evidence: ${file}`);
  }
  return evidence;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await demo();
}
