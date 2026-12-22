import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  address, amount, chainTime, checkTestnet, deploymentFile, fundedAccount, invoke,
  jny, makeTrip, read, readDeployment, submit, tripId, waitUntil, writeJson,
} from "./testnet.mjs";

await checkTestnet();
const config = await readDeployment();
const transactions = [];
const [organizer, operator, ...riders] = await Promise.all(
  ["Organizer", "Operator", "Rider 1", "Rider 2", "Rider 3", "Rider 4", "Rider 5"]
    .map((name) => fundedAccount(`Seed ${name}`, transactions)),
);
await Promise.all(riders.map((rider, index) => submit(
  rider, invoke(config.token.id, "faucet", address(rider)),
  `Seed faucet: Rider ${index + 1}`, transactions,
)));

const quote = jny(60);
const capacity = 5;
const call = (method, ...args) => invoke(config.jitney.id, method, ...args);
async function pledge(id, caps) {
  for (const [index, cap] of caps.entries()) {
    await submit(riders[index], call("join", tripId(id), address(riders[index]), amount(jny(cap))),
      `Seed trip ${id}: Rider ${index + 1} join`, transactions);
  }
}

const deadline = await chainTime() + 28 * 86_400;
const open = await makeTrip(organizer, operator, config, {
  title: "Meetup shuttle", quote, capacity, deadline, lockTime: deadline - 5,
}, transactions);
await pledge(open, [20, 20, 20]);
const preview = await read(null, config.jitney.id, "preview", tripId(open));
assert.equal(preview.seated_if_closed_now, 3);
assert.equal(preview.max_share_if_closed_now, jny(20));

const lockTime = await chainTime() + 175;
const settled = await makeTrip(organizer, operator, config, {
  title: "Conference shuttle", quote, capacity, lockTime, deadline: lockTime + 5,
}, transactions);
await pledge(settled, [20, 20, 20, 12, 12]);
const unfunded = await makeTrip(organizer, operator, config, {
  title: "Unfunded demo", quote, capacity, lockTime, deadline: lockTime + 5,
}, transactions);
await pledge(unfunded, [12, 12, 12, 12, 11]);
const extraRiders = await Promise.all(
  Array.from({ length: 5 }, (_, index) => fundedAccount(`Unfunded rider ${index + 6}`, transactions)),
);
await Promise.all(extraRiders.map((rider, index) => submit(
  rider, invoke(config.token.id, "faucet", address(rider)),
  `Seed faucet: Unfunded rider ${index + 6}`, transactions,
)));
for (const [index, rider] of extraRiders.entries()) {
  await submit(rider, call("join", tripId(unfunded), address(rider), amount(jny(11))),
    `Seed trip ${unfunded}: Rider ${index + 6} join`, transactions);
}
await waitUntil(lockTime + 5);
await submit(organizer, call("close", tripId(settled)), `Seed trip ${settled}: close`, transactions);
await submit(organizer, call("close", tripId(unfunded)), `Seed trip ${unfunded}: close`, transactions);
const result = await read(null, config.jitney.id, "get_trip", tripId(settled));
assert.equal(result.seated, 5);
assert.equal(await read(null, config.token.id, "balance", address(operator)), jny(60));
for (const [index, rider] of riders.slice(0, 3).entries()) {
  await submit(organizer, call("claim", tripId(settled), address(rider)),
    `Seed trip ${settled}: Rider ${index + 1} claim`, transactions);
}
const refunds = await read(null, config.jitney.id, "get_pledges", tripId(unfunded));
assert.equal(refunds.length, 10);
assert.ok(refunds.every((rider) => !rider.seated && !rider.claimed && rider.refund === rider.cap));
config.seeded = { open, settled, unfunded, deadline, transactions };
await writeJson(fileURLToPath(deploymentFile), config);
console.log(`Seeded open trip #${open}, settled trip #${settled} and unfunded trip #${unfunded}.`);
