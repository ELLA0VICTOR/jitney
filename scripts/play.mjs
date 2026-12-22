/** The steps of a round as plain functions, for the scripts that play whole rounds on Testnet. */
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Client as DeskClient } from "../packages/bindings/desk.ts";
import { Client as TokenClient } from "../packages/bindings/demo-token.ts";
import { Client as MarketClient } from "../packages/bindings/market.ts";
import {
  outcomeOf, payoutsOf, publicKey, readMarket, readStored, roundKeyFromSignature, roundKeyMessage, seal, secretToBytes, storageKey,
} from "../packages/core/src/index.ts";
import { caller, chainTime, server, waitUntil } from "./testnet.mjs";

export const deploymentFile = new URL("../deployments/testnet.json", import.meta.url);
/** Testnet opens 80 tickets in one transaction, and pays about 30 before its events run out. */
const OPEN_AT_ONCE = 40;
const PAY_AT_ONCE = 20;
/** Ledgers close every 5 seconds and their clock can be a little behind. */
const LATE = 2;

export async function connect() {
  const deployment = JSON.parse(await readFile(deploymentFile, "utf8"));
  return {
    deployment, network: deployment.networkPassphrase,
    token: caller(TokenClient, deployment.token.id), desk: caller(DeskClient, deployment.desk.id),
  };
}

export async function dollarsOf(world, address) {
  const [amount] = await readStored(server, world.token.id, [storageKey("Balance", address)]);
  return amount ?? 0n;
}

/** Opens a question. `closes` and `decide` are seconds from now. The key comes from the creator's signature. */
export async function openRound(world, creator, { closes, decide, answers, name, grant = 0n, ...texts }, log) {
  const nonce = randomBytes(32);
  const secret = roundKeyFromSignature(creator.signMessage(
    roundKeyMessage({ networkPassphrase: world.network, factory: world.desk.id, nonce })));
  const behind = await chainTime() - Date.now() / 1_000;
  const terms = {
    ...texts, grant, nonce, key: Buffer.from(publicKey(secret)),
    answers: answers.map(({ title, why = "", payee }) => ({ title, why, payee })),
  };
  // Questions opened at the same moment get in each other's way. The times count from the attempt that works.
  const timed = () => {
    const now = Math.floor(Date.now() / 1_000 + behind);
    return Object.assign(terms, { closes: closes.map((seconds) => BigInt(now + seconds)), decide_by: BigInt(now + decide) });
  };
  const id = await world.desk.send(creator, "open", () => ({ creator: creator.publicKey(), terms: timed() }), `${name}: open the question`, log);
  return { name, id, creator, secret, terms, log, contract: caller(MarketClient, id) };
}

export const look = (round) => readMarket(server, round.id);

export function sealFor(round, buyer, answer) {
  const { point, hidden } = seal({ roundKey: round.terms.key, market: round.id, buyer: buyer.publicKey() }, answer);
  return { point: Buffer.from(point), hidden: Buffer.from(hidden) };
}

export const buy = (round, buyer, seals, label) =>
  round.contract.send(buyer, "back", { who: buyer.publicKey(), seals }, `${round.name}: ${label}`, round.log);
export const back = (round, buyer, answers, label = `buy ${answers.length} sealed tickets`) =>
  buy(round, buyer, answers.map((answer) => sealFor(round, buyer, answer)), label);

export async function pick(round, answers) {
  await waitUntil(Number(round.terms.closes[2]) + LATE, `${round.name} to close`);
  await round.contract.send(round.creator, "pick", { answers, key: Buffer.from(secretToBytes(round.secret)) }, `${round.name}: pick`, round.log);
}

export async function cancel(round, presser) {
  await waitUntil(Number(round.terms.decide_by) + LATE, `the last moment to pick in ${round.name}`);
  await round.contract.send(presser, "cancel", {}, `${round.name}: cancel, because nobody picked`, round.log);
}

/** Opens every ticket, pays everyone and settles. Returns the finished market. */
export async function finish(round, presser) {
  const { state } = await look(round);
  for (let left = state.revealed ? state.tickets - state.opened : 0; left > 0;) {
    left = await round.contract.send(presser, "open", { count: OPEN_AT_ONCE }, `${round.name}: open tickets`, round.log);
  }
  for (let start = 0; start < state.tickets; start += PAY_AT_ONCE) {
    const tickets = Array.from({ length: Math.min(PAY_AT_ONCE, state.tickets - start) }, (_, index) => start + index);
    await round.contract.send(presser, "pay_many", { tickets }, `${round.name}: pay ${tickets.length} tickets`, round.log);
  }
  await round.contract.send(presser, "settle", {}, `${round.name}: settle`, round.log);
  return look(round);
}

/** What the formulas in packages/core say every ticket gets, what goes back and what is destroyed. */
export function expected(market) {
  const { round, state, tickets } = market;
  const payouts = payoutsOf(market);
  if (state.cancelled) return { payouts, returned: round.grant, destroyed: round.prize };
  const { returned, destroyed } = outcomeOf(market, state.picked, tickets.map(({ pick: answer }) => answer));
  return { payouts, returned, destroyed };
}
