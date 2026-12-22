/** Gate 1: the whole idea on real Testnet, with fresh accounts and real signatures. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import { Client as DeskClient } from "../packages/bindings/desk.ts";
import { Client as TokenClient } from "../packages/bindings/demo-token.ts";
import { Client as MarketClient } from "../packages/bindings/market.ts";
import {
  publicKey, readMarket, roundKeyFromSignature, roundKeyMessage, seal, secretToBytes, settlement, unseal,
} from "../packages/core/src/index.ts";
import { deployer } from "./deployer.mjs";
import { deploymentFile } from "./deploy.mjs";
import {
  UNIT, caller, chainTime, checkTestnet, createAccounts, mergeAccounts, server, simulate, waitUntil, writeJson,
} from "./testnet.mjs";

const output = fileURLToPath(new URL("../../evidence/gate1.json", import.meta.url));
const LIMITS = { instructions: 400_000_000, writeEntries: 200, writeBytes: 132_096 };
const TICKET = 5n * UNIT;
const ACCOUNTS = 14;
/** Enough for the dearest part, which is 40 tickets for one account. What is left goes back. */
const LUMENS = 800;
const report = { startedAt: new Date().toISOString(), result: "running", transactions: [], checks: [] };

const check = (name, detail) => {
  report.checks.push({ name, ...detail });
  console.log(`PASS  ${name}`);
};
const range = (count) => Array.from({ length: count }, (_, index) => index);
const equal = (left, right) => Buffer.compare(Buffer.from(left), Buffer.from(right)) === 0;

let world;
let leftovers = async () => {};

/** The creator signs the same message twice. Both signatures must give the same key. */
function roundKey(creator, nonce) {
  const message = roundKeyMessage({ networkPassphrase: world.network, factory: world.desk.id, nonce });
  const [first, second] = [0, 1].map(() => roundKeyFromSignature(creator.signMessage(message)));
  assert.equal(first, second, "the wallet signs the same message differently each time");
  return first;
}

async function openRound(creator, options) {
  const { answers, prize, ticket, closes, decide, question, evidence } = options;
  const nonce = randomBytes(32);
  const secret = roundKey(creator, nonce);
  const now = await chainTime();
  const terms = {
    question, about: "Gate 1 test round.", creator_name: "Gate 1", kind: "Business", photo: "cart",
    key: Buffer.from(publicKey(secret)), nonce,
    answers: range(answers).map((index) => ({ title: `Opening answer ${index + 1}`, why: "A test answer.", payee: undefined })),
    ticket, prize, grant: 0n,
    closes: closes.map((seconds) => BigInt(now + seconds)), decide_by: BigInt(now + decide),
  };
  const id = await world.desk.send(creator, "open", { creator: creator.publicKey(), terms }, `${question}: open`, evidence);
  return { market: caller(MarketClient, id), secret, terms, creator, evidence, question };
}

const sealFor = (round, buyer, answer) =>
  seal({ roundKey: round.terms.key, market: round.market.id, buyer: buyer.publicKey() }, answer);
const asArgument = ({ point, hidden }) => ({ point: Buffer.from(point), hidden: Buffer.from(hidden) });
const back = (round, buyer, seals, label) => round.market.send(
  buyer, "back", { who: buyer.publicKey(), seals: seals.map(asArgument) }, `${round.question}: ${label}`, round.evidence,
);
const balance = (account) => world.token.read("balance", { id: typeof account === "string" ? account : account.publicKey() });
const look = (round) => readMarket(server, round.market.id);

async function payEveryone(round, presser, tickets) {
  for (let start = 0; start < tickets; start += 20) {
    const numbers = range(Math.min(20, tickets - start)).map((index) => start + index);
    await round.market.send(presser, "pay_many", { tickets: numbers }, `${round.question}: pay ${numbers.length} tickets`, round.evidence);
  }
  await round.market.send(presser, "settle", {}, `${round.question}: settle`, round.evidence);
  assert.equal(await balance(round.market.id), 0n, "the market must end on zero");
}

/** What each ticket must pay, from the formula in packages/core. */
function expectedPayouts({ round, state, tickets }) {
  const sums = settlement({
    ticket: round.ticket, prize: round.prize, base: state.base, picked: state.picked.length,
    tickets: state.tickets, favourite: state.favourite, won: state.won,
  });
  const payouts = tickets.map((ticket) => (
    ticket.pick !== null && state.picked.includes(ticket.pick)
      ? round.ticket + sums.extra[ticket.period] : round.ticket / 2n));
  return { sums, payouts };
}

async function checkPayouts(round, startMoney, people) {
  const market = await look(round);
  const { tickets } = market;
  const { sums, payouts } = expectedPayouts(market);
  for (const person of people) {
    const mine = tickets.map((ticket, index) => [ticket, payouts[index]]).filter(([ticket]) => ticket.who === person.publicKey());
    const spent = BigInt(mine.length) * market.round.ticket;
    const paid = mine.reduce((sum, [, amount]) => sum + amount, 0n);
    assert.equal(await balance(person), startMoney.get(person) - spent + paid);
  }
  assert.equal(await balance(round.creator), startMoney.get(round.creator) - market.round.prize + sums.returned);
  const paidOut = payouts.reduce((sum, amount) => sum + amount, 0n);
  assert.equal(paidOut + sums.returned + sums.destroyed, market.round.prize + BigInt(tickets.length) * market.round.ticket);
  return { tickets, payouts, sums };
}

async function measureOpening(round, tickets) {
  const rows = [];
  for (const count of [10, 25, 50, 60, 70, 80, 90, 100].filter((value) => value <= tickets)) {
    try {
      const { result } = await simulate(round.creator.publicKey(), round.market.operation("open", { count }), "measure");
      const { resources } = result.transactionData.build();
      rows.push({
        count, instructions: Number(resources.instructions),
        writeEntries: resources.footprint.readWrite.length, writeBytes: Number(resources.writeBytes),
      });
    } catch (error) {
      rows.push({ count, refused: String(error.message).slice(0, 160) });
      break;
    }
  }
  const fits = rows.filter((row) => !row.refused && Object.entries(LIMITS).every(([name, limit]) => row[name] <= limit));
  return { rows, largest: fits.at(-1)?.count ?? 0 };
}

async function sealInBrowser(round, buyer, answer) {
  const pages = await createServer({
    root: fileURLToPath(new URL("./seal-page/", import.meta.url)), configFile: false, logLevel: "error",
    server: { host: "127.0.0.1", port: 0, fs: { allow: [fileURLToPath(new URL("..", import.meta.url))] } },
  });
  await pages.listen();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pages.resolvedUrls.local[0]);
    await page.getByText("Ready").waitFor({ timeout: 60_000 });
    const sealed = await page.evaluate((input) => window.sealInPage(...input),
      [[...round.terms.key], round.market.id, buyer.publicKey(), answer]);
    return { ...sealed, browser: `Chromium ${browser.version()}` };
  } finally {
    await browser.close();
    await pages.close();
  }
}

async function fullRound(people, startMoney, evidence) {
  const [creator, stranger, first, second, third, copier] = people;
  const round = await openRound(creator, {
    question: "Round 1", answers: 8, prize: 600n * UNIT, ticket: TICKET, closes: [150, 200, 230], decide: 1_500, evidence,
  });
  check("a question with 8 opening answers opened through the factory", { market: round.market.id });
  const sealed = await sealInBrowser(round, first, 2);
  const added = await round.market.send(stranger, "add", {
    by: stranger.publicKey(), title: "A stranger's answer", why: "Nobody else said it.",
  }, "Round 1: a stranger adds an answer", evidence);
  assert.equal(added, 8);
  check("a stranger added an answer", { answer: added });

  const spread = (buyer, answers) => answers.map((answer) => sealFor(round, buyer, answer));
  await back(round, first, [sealed, ...spread(first, [2, 2, 2, 5, 5, 1, 0, 3, 4, 6, 7, 8, 2, 2, 1, 1, 0, 3, 3])], "20 tickets, one sealed in a browser");
  check("a real browser page sealed a ticket", { browser: sealed.browser, milliseconds: Math.round(sealed.ms) });
  await back(round, copier, [sealed], "a copied ticket is bought");
  await back(round, second, spread(second, range(20).map((index) => index % 9)), "20 tickets");
  await back(round, third, spread(third, range(20).map((index) => (index % 3 ? 5 : 2))), "20 tickets");
  await back(round, first, spread(first, range(20).map((index) => (index % 2 ? 1 : 6))), "20 more tickets");

  const repeated = await round.market.refused(second.publicKey(), "add", {
    by: second.publicKey(), title: "  a STRANGERS... Answer ", why: "",
  }, "repeated answer");
  assert.equal(repeated, 9);
  check("a repeated answer with other capitals, spaces and dots is refused", { error: repeated });
  const reused = await world.desk.refused(creator.publicKey(), "open", {
    creator: creator.publicKey(), terms: { ...round.terms, nonce: randomBytes(32), closes: round.terms.closes.map((time) => time + 600n) },
  }, "used key");
  assert.equal(reused, 101);
  check("a used round key is refused", { error: reused });
  const early = await round.market.refused(creator.publicKey(), "pick", { answers: [2], key: Buffer.from(secretToBytes(round.secret)) }, "early pick");
  assert.equal(early, 3);

  await waitUntil(Number(round.terms.closes[0]) + 1, "the second period of round 1");
  await back(round, third, spread(third, range(20).map((index) => (index % 4 ? 7 : 2))), "20 tickets in the second period");

  const before = await look(round);
  const hidden = before.tickets.filter((ticket) => ticket.seal);
  assert.equal(hidden.length, before.state.tickets - 1);
  assert(hidden.every((ticket) => ticket.pick === null) && before.heat.every((heat) => heat === 0));
  const creatorReads = unseal(hidden[0].seal, round.secret, { market: round.market.id, buyer: first.publicKey() });
  const copierReads = unseal(hidden[20].seal, round.secret, { market: round.market.id, buyer: copier.publicKey() });
  assert.equal(creatorReads, 2);
  assert.equal(copierReads, null);
  check("stored tickets show no answer before the pick, and the creator can read them", { sealedTickets: hidden.length });

  await waitUntil(Number(round.terms.closes[2]) + 1, "round 1 to close");
  const wrongKey = Buffer.alloc(32);
  wrongKey[31] = 5;
  const wrong = await round.market.refused(creator.publicKey(), "pick", { answers: [2], key: wrongKey }, "wrong key");
  assert.equal(wrong, 8);
  check("a pick with the wrong key is refused", { error: wrong });
  const key = Buffer.from(secretToBytes(round.secret));
  await round.market.send(creator, "pick", { answers: [2], key }, "Round 1: pick", evidence);
  const again = await round.market.refused(creator.publicKey(), "pick", { answers: [1], key }, "second pick");
  assert.equal(again, 6);
  check("a second pick is refused", { error: again });

  const measured = await measureOpening(round, before.state.tickets);
  report.opening = measured;
  assert(measured.largest >= 10, "fewer than 10 tickets open at a time");
  let left = await round.market.send(stranger, "open", { count: measured.largest }, `Round 1: open ${measured.largest} tickets at once`, evidence);
  check(`the contract opened ${measured.largest} tickets in one real transaction`, { measured: measured.rows });
  while (left > 0) left = await round.market.send(stranger, "open", { count: 25 }, "Round 1: open the rest", evidence);
  await payEveryone(round, stranger, before.state.tickets);
  const result = await checkPayouts(round, startMoney, people.slice(1));
  const copy = result.tickets.findIndex((ticket) => ticket.who === copier.publicKey());
  assert.equal(result.payouts[copy], TICKET / 2n);
  assert(equal(result.tickets[copy].seal.point, result.tickets[1].seal.point));
  check("a copied ticket was bought and lost", { original: result.payouts[1], copy: result.payouts[copy] });
  check("every payout equals the formula and the market holds exactly zero", { settlement: result.sums });
}

async function neverPicked(people, startMoney, evidence) {
  const [creator, first, second] = people;
  const round = await openRound(creator, {
    question: "Round 2", answers: 2, prize: 10n * TICKET, ticket: TICKET, closes: [80, 95, 110], decide: 171, evidence,
  });
  await back(round, first, range(6).map(() => sealFor(round, first, 0)), "6 tickets");
  await back(round, second, range(4).map(() => sealFor(round, second, 1)), "4 tickets");
  const full = await round.market.refused(second.publicKey(), "back", {
    who: second.publicKey(), seals: [asArgument(sealFor(round, second, 1))],
  }, "past the room");
  assert.equal(full, 11);
  check("a ticket past the room left is refused", { error: full });
  await waitUntil(Number(round.terms.decide_by) + 1, "the creator of round 2 to miss the decision date");
  await round.market.send(first, "cancel", {}, "Round 2: cancel", evidence);
  await payEveryone(round, first, 10);
  assert.equal(await balance(first), startMoney.get(first));
  assert.equal(await balance(second), startMoney.get(second));
  assert.equal(await balance(creator), startMoney.get(creator) - 10n * TICKET);
  check("no pick: every ticket went back in full and the creator lost the prize", { market: round.market.id });
}

async function cheatingCreator(people, startMoney, evidence) {
  const [creator, shill, ...honest] = people;
  const round = await openRound(creator, {
    question: "Round 3", answers: 16, prize: 30n * TICKET, ticket: TICKET, closes: [120, 135, 150], decide: 900, evidence,
  });
  const own = await round.market.send(shill, "add", { by: shill.publicKey(), title: "The creator's own answer", why: "" }, "Round 3: the creator's second account adds an answer", evidence);
  await back(round, shill, range(5).map(() => sealFor(round, shill, own)), "the creator's second account buys 5 tickets");
  for (const [index, buyer] of honest.entries()) {
    await back(round, buyer, [5, index, 9].map((answer) => sealFor(round, buyer, answer)), "3 honest tickets");
  }
  await waitUntil(Number(round.terms.closes[2]) + 1, "round 3 to close");
  await round.market.send(creator, "pick", { answers: [own], key: Buffer.from(secretToBytes(round.secret)) }, "Round 3: the creator picks its own answer", evidence);
  while (await round.market.send(shill, "open", { count: 25 }, "Round 3: open", evidence) > 0);
  await payEveryone(round, shill, 6 + honest.length * 3);
  await checkPayouts(round, startMoney, people.slice(1));
  const lost = async (accounts) => {
    const now = await Promise.all(accounts.map(balance));
    return accounts.reduce((sum, account, index) => sum + startMoney.get(account) - now[index], 0n);
  };
  const [cheatLost, honestLost] = await Promise.all([lost([creator, shill]), lost(honest)]);
  assert(cheatLost >= honestLost && honestLost > 0n);
  check("a creator who backs and picks its own answer loses at least as much as honest backers together", { cheatLost, honestLost });
}

async function main() {
  await checkTestnet();
  const evidence = report.transactions;
  const deployment = JSON.parse(await readFile(deploymentFile, "utf8"));
  evidence.push(...deployment.transactions);
  const funder = await deployer(ACCOUNTS * LUMENS, evidence);
  const accounts = await createAccounts(funder, ACCOUNTS, evidence, String(LUMENS));
  leftovers = () => mergeAccounts(accounts, funder, evidence);
  report.contracts = { token: deployment.token, desk: deployment.desk, market: deployment.market };
  world = {
    network: deployment.networkPassphrase,
    token: caller(TokenClient, deployment.token.id), desk: caller(DeskClient, deployment.desk.id),
  };
  check("token, market code and factory deployed", { token: world.token.id, factory: world.desk.id });
  await Promise.all(accounts.map((account, index) => world.token.send(account, "faucet", { to: account.publicKey() }, `faucet for account ${index + 1}`, evidence)));
  const startMoney = new Map(await Promise.all(accounts.map(async (account) => [account, await balance(account)])));
  assert([...startMoney.values()].every((amount) => amount === 1_000n * UNIT));
  await Promise.all([
    fullRound(accounts.slice(0, 6), startMoney, evidence),
    neverPicked(accounts.slice(6, 9), startMoney, evidence),
    cheatingCreator(accounts.slice(9, 14), startMoney, evidence),
  ]);
  const fees = evidence.reduce((sum, { feeXlm }) => sum + Number(feeXlm ?? 0), 0);
  report.spentXlm = fees.toFixed(2);
}

try {
  await main();
  report.result = "PASS";
} catch (error) {
  report.result = "FAIL";
  report.failure = String(error.message ?? error);
  console.error("FAIL", error);
  process.exitCode = 1;
} finally {
  await leftovers().catch((error) => console.log(`The leftover XLM stayed behind: ${error.message}`));
  report.finishedAt = new Date().toISOString();
  await writeJson(output, report);
  console.log(`${report.result}: ${report.checks.length} checks, ${report.transactions.length} transactions, saved to evidence/gate1.json`);
}
