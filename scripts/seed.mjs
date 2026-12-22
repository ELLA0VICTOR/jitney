/**
 * Opens our sample questions on Testnet, one for every state a visitor can find. Run it again to
 * carry on after a failure: questions that are ready stay as they are. The keys of the invented
 * creators and buyers stay in a file git ignores.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Asset, BASE_FEE, Keypair, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { deployer } from "./deployer.mjs";
import { back, cancel, connect, finish, openRound, pick } from "./play.mjs";
import { SAMPLES } from "./samples.mjs";
import { UNIT, balanceOf, chainTime, checkTestnet, send, server, writeJson } from "./testnet.mjs";

/** Open questions stay open until then, well past Jan 20. */
const CLOSES = "2027-01-22T12:00:00Z";
const DECIDE = "2027-01-25T12:00:00Z";
const SHORT = [90, 130, 170];
const LUMENS = { creator: 1_300, buyer: 450 };
const KEEP = 5n * UNIT;
const MOST_CREATED = 90;
const MOST_SIGNERS = 18;

const secrets = new URL("../.secrets/", import.meta.url);
const progressFile = new URL("seed.json", secrets);
const samplesFile = fileURLToPath(new URL("../deployments/samples.json", import.meta.url));
const output = fileURLToPath(new URL("../evidence/seed.json", import.meta.url));

const progress = await readFile(progressFile, "utf8").then(JSON.parse, (error) => {
  if (error.code !== "ENOENT") throw new Error("The seed file could not be read");
  return { people: {}, done: {} };
});
async function save() {
  await mkdir(secrets, { recursive: true });
  await writeFile(progressFile, JSON.stringify(progress), { mode: 0o600 });
}
/** The same invented person keeps the same account in every run. */
function person(name) {
  progress.people[name] ??= Keypair.random().secret();
  return Keypair.fromSecret(progress.people[name]);
}
const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, index) => list.slice(index * size, (index + 1) * size));

const evidence = [];
const buyersOf = ({ id, buyers }) => buyers.map((_, index) => person(`${id} buyer ${index + 1}`));
const teamsOf = ({ id, answers, grant }) => (grant ? answers.map((_, index) => person(`${id} team ${index + 1}`)) : []);

async function classic(source, operations, signers, label) {
  const builder = new TransactionBuilder(await server.getAccount(source.publicKey()), {
    fee: String(Number(BASE_FEE) * 10), networkPassphrase: Networks.TESTNET,
  });
  operations.forEach((operation) => builder.addOperation(operation));
  const tx = builder.setTimeout(90).build();
  tx.sign(source, ...signers);
  await send(tx, label, evidence);
}

/** Tops up every account a question needs, from one purse. */
async function fund(questions) {
  const wants = new Map();
  for (const question of questions) {
    const creator = person(question.creator).publicKey();
    wants.set(creator, (wants.get(creator) ?? 0) + LUMENS.creator);
    for (const key of buyersOf(question)) wants.set(key.publicKey(), LUMENS.buyer);
    for (const key of teamsOf(question)) wants.set(key.publicKey(), LUMENS.buyer / 3);
  }
  const has = await Promise.all([...wants.keys()].map(balanceOf));
  const short = [...wants].flatMap(([address, want], index) => (has[index] < BigInt(want) * UNIT
    ? [{ address, isNew: has[index] === 0n, amount: String(want - Math.floor(Number(has[index] / UNIT))) }] : []));
  const purse = await deployer(short.reduce((sum, { amount }) => sum + Number(amount), 0), evidence);
  for (const part of chunks(short, MOST_CREATED)) {
    await classic(purse, part.map(({ address, isNew, amount }) => (isNew
      ? Operation.createAccount({ destination: address, startingBalance: amount })
      : Operation.payment({ destination: address, amount, asset: Asset.native() }))), [], `give ${part.length} sample accounts test XLM`);
  }
  return purse;
}

async function getDollars(world, key) {
  if (await world.token.refused(key.publicKey(), "faucet", { to: key.publicKey() }, "faucet").catch(() => 0)) return;
  await world.token.send(key, "faucet", { to: key.publicKey() }, "get 1,000 test dollars", evidence);
}

async function play(world, question) {
  const { id, state, creator: name, buyers, answers, added = [], picks, grant = 0, ...rest } = question;
  const creator = person(name);
  const people = buyersOf(question);
  const teams = teamsOf(question);
  const now = await chainTime();
  const seconds = (day) => Math.floor(Date.parse(day) / 1_000) - now;
  const last = seconds(CLOSES);
  const long = state === "open";
  const closes = long ? [Math.floor(last / 3), Math.floor(last * 2 / 3), last] : SHORT;
  const decide = state === "refunded" ? SHORT[2] + 61 : seconds(DECIDE);
  const round = await openRound(world, creator, {
    name: id, question: rest.question, about: rest.about, kind: rest.kind, photo: rest.photo, creator_name: name,
    prize: BigInt(rest.prize) * UNIT, ticket: BigInt(rest.ticket) * UNIT, grant: BigInt(grant) * UNIT, closes, decide,
    answers: answers.map((answer, index) => ({ ...answer, payee: teams[index]?.publicKey() })),
  }, evidence);
  for (const [index, answer] of added.entries()) {
    const by = people[index];
    await round.contract.send(by, "add", { by: by.publicKey(), ...answer }, `${id}: add an answer`, evidence);
  }
  for (const [index, team] of teams.entries()) {
    await round.contract.send(team, "agree", { answer: index }, `${id}: a team agrees to be listed`, evidence);
  }
  for (const [index, buyer] of people.entries()) await back(round, buyer, buyers[index]);
  if (rest.raise) await round.contract.send(creator, "raise", { more: BigInt(rest.raise) * UNIT }, `${id}: add to the prize`, evidence);
  if (state === "picked") await pick(round, picks);
  if (state === "refunded") await cancel(round, creator);
  if (state === "picked" || state === "refunded") await finish(round, creator);
  progress.done[id] = round.id;
  await save();
  console.log(`Ready: ${rest.question} (${state})`);
}

await checkTestnet();
const world = await connect();
if (progress.factory !== world.desk.id) Object.assign(progress, { factory: world.desk.id, done: {} });
const missing = SAMPLES.filter(({ id }) => !progress.done[id]);
console.log(`${SAMPLES.length - missing.length} sample questions are ready, ${missing.length} to open.`);
if (missing.length) {
  const creators = missing.map(({ creator }) => person(creator));
  const everyone = [...new Map([...creators, ...missing.flatMap(buyersOf)].map((key) => [key.publicKey(), key])).values()];
  missing.flatMap(teamsOf);
  await save();
  const purse = await fund(missing);
  for (const part of chunks(everyone, 20)) await Promise.all(part.map((key) => getDollars(world, key)));
  // One creator's questions follow each other, because an account sends one transaction at a time.
  const results = await Promise.allSettled([...Map.groupBy(missing, ({ creator }) => creator).values()].map(async (questions) => {
    for (const question of questions) await play(world, question);
  }));
  for (const part of chunks([...everyone, ...missing.flatMap(teamsOf)], MOST_SIGNERS)) {
    const held = await Promise.all(part.map((key) => balanceOf(key.publicKey())));
    const spare = part.flatMap((key, index) => (held[index] > KEEP * 2n
      ? [Operation.payment({ source: key.publicKey(), destination: purse.publicKey(), amount: String(Number(held[index] - KEEP) / 1e7), asset: Asset.native() })] : []));
    if (spare.length) await classic(purse, spare, part.filter((_, index) => held[index] > KEEP * 2n), "sample accounts hand back unused test XLM");
  }
  await writeJson(samplesFile, { markets: SAMPLES.flatMap(({ id }) => progress.done[id] ?? []) });
  await writeJson(output, { finishedAt: new Date().toISOString(), questions: Object.fromEntries(SAMPLES.map(({ id, state }) => [id, { state, market: progress.done[id] }])), transactions: evidence });
  const failed = results.filter(({ status }) => status === "rejected");
  failed.forEach(({ reason }) => console.error("FAIL", reason.message));
  if (failed.length) process.exitCode = 1;
}
