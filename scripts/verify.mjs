import { checkTestnet, count, encodeJson, read, readDeployment, tripEvents, tripId } from "./testnet.mjs";

const input = process.argv[2];
if (!input || !/^[1-9]\d*$/.test(input) || BigInt(input) > (1n << 64n) - 1n) {
  throw new Error("Usage: npm run verify -- <tripId>");
}

await checkTestnet();
const { jitney } = await readDeployment();
const id = BigInt(input);
const arg = tripId(id);
const trip = await read(null, jitney.id, "get_trip", arg);
const pages = [];
for (let start = 0; start < trip.next_order; start += 16) {
  pages.push(...await read(null, jitney.id, "get_pledge_page", arg, count(start)));
}
const [preview, events] = await Promise.all([
  read(null, jitney.id, "preview", arg),
  tripEvents(jitney, id),
]);
console.log(encodeJson({ trip, preview, pledges: pages, events }));
