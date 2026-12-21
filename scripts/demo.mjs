import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { rpc } from "@stellar/stellar-sdk";
import { deploy } from "./deploy.mjs";
import {
  address, amount, chainTime, checkTestnet, fundedAccount, invoke, jny, makeTrip,
  read, readDeployment, simulate, submit, tripId, waitUntil, writeJson,
} from "./testnet.mjs";

const cases = [
  { title: "Trip A", caps: [20, 20, 20, 12, 12], charges: [12, 12, 12, 12, 12] },
  { title: "Trip B", caps: [20, 20, 12], charges: [0, 0, 0] },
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
  const { title, caps, charges } = scenario;
  const transactions = evidence.transactions;
  const call = (method, ...args) => invoke(config.jitney.id, method, ...args);
  const readJitney = (method, ...args) => read(organizer, config.jitney.id, method, ...args);
  const balance = (who) => read(organizer, config.token.id, "balance", address(who));
  const balances = () => Promise.all([operator, config.jitney.id, ...riders].map(balance));
  const before = await balances();
  const lockTime = await chainTime() + Math.max(60, 12 * riders.length);
  const deadline = lockTime + 5;
  const quote = jny(60);
  const id = await makeTrip(organizer, operator, config, {
    title, lockTime, deadline, quote, capacity: 5,
  }, transactions);
  const arg = tripId(id);
  const trip = { title, id, quote, lockTime, deadline, before };
  evidence.trips.push(trip);

  for (const [index, rider] of riders.entries()) {
    await submit(rider, call("join", arg, address(rider), amount(jny(caps[index]))),
      `${title}: Rider ${index + 1} join`, transactions);
  }
  const locked = caps.reduce((sum, cap) => sum + jny(cap), 0n);
  assert.equal(await balance(config.jitney.id) - before[1], locked, `${title}: locked caps`);

  console.log(`${title} · #${id} · waiting for the deadline`);
  await waitUntil(deadline);
  await submit(riders[0], call("close", arg), `${title}: close`, transactions);
  const state = await readJitney("get_trip", arg);
  const pledges = await readJitney("get_pledges", arg);
  const seated = charges.filter((charge) => charge > 0).length;
  const operatorPaid = seated ? quote : 0n;
  assert.equal(state.seated, seated, `${title}: seated count`);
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
      assert.deepEqual(await balances(), afterFirstClaim, "a duplicate claim must leave balances unchanged");
    }
  }

  const after = await balances();
  assert.deepEqual(after, [
    before[0] + operatorPaid, before[1],
    ...charges.map((charge, index) => before[index + 2] - jny(charge)),
  ]);
  const refunded = refunds.reduce((sum, refund) => sum + refund, 0n);
  assert.equal(locked, operatorPaid + refunded, `${title}: escrow reconciliation`);
  Object.assign(trip, { seated, locked, operatorPaid, refunded, pledges, after });
  const labels = ["Operator", "Escrow", ...riders.map((_, index) => `Rider ${index + 1}`)];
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
    const labels = ["Organizer", "Operator", ...Array.from({ length: 5 }, (_, index) => `Rider ${index + 1}`)];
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
