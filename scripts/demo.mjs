/**
 * Five real rounds on Testnet with new accounts: one full round, one refund and three attacks.
 * Every balance is checked against the formulas. Needs nothing but Node. Takes three to five minutes.
 */
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { NAME } from "../packages/core/src/index.ts";
import { back, buy, cancel, connect, dollarsOf, expected, finish, look, openRound, pick } from "./play.mjs";
import { UNIT, checkTestnet, createAccounts, friendbotAccount, writeJson } from "./testnet.mjs";

const output = fileURLToPath(new URL("../evidence/demo.json", import.meta.url));
const TICKET = 5n * UNIT;
const PRIZE = 60n * UNIT;
const FAUCET = 1_000n * UNIT;
const CLOSES = [35, 55, 75];
const PEOPLE = 4;
const report = { startedAt: new Date().toISOString(), result: "running", rounds: [], transactions: [] };
const dollars = (amount) => `$${(Number(amount) / Number(UNIT)).toFixed(2)}`;

const question = (name, extra = {}) => ({
  name, question: name, about: "A practice round from npm run demo.", creator_name: "npm run demo", kind: "Practice", photo: "street",
  answers: ["The harbour", "The station", "The market", "The library"].map((title) => ({ title })),
  prize: PRIZE, ticket: TICKET, closes: CLOSES, decide: 3_600, ...extra,
});

/** Each player is one row: what happens in the round, and what must be true afterwards. */
const ROUNDS = [
  {
    name: "Full round",
    async play(round, [creator, anna, ben, cleo]) {
      await back(round, anna, [2, 2]);
      await round.contract.send(ben, "add", { by: ben.publicKey(), title: "The old quarry", why: "Nobody else said it." }, "Full round: add an answer", round.log);
      await back(round, cleo, [0, 4]);
      const { tickets } = await look(round);
      assert(tickets.filter(({ seal }) => seal).every(({ pick: answer }) => answer === null), "a sealed ticket shows its answer");
      await pick(round, [2]);
      return finish(round, creator);
    },
    check: () => "The right tickets won and the rest got half back",
  },
  {
    name: "Refund", options: { decide: 137 },
    async play(round, [, anna, ben, cleo]) {
      await back(round, anna, [0, 1]);
      await back(round, ben, [3]);
      await cancel(round, cleo);
      return finish(round, cleo);
    },
    check({ market, lost }, [, anna, ben]) {
      assert(market.state.cancelled);
      assert.equal(lost(anna) + lost(ben), 0n, "a refund must be whole");
      return "Nobody picked, so every ticket went back whole";
    },
  },
  {
    name: "Attack 1: own answer",
    async play(round, [creator, honest, second]) {
      await back(round, honest, [0, 0]);
      await back(round, second, [1, 1], "the creator's second account buys 2 tickets");
      await pick(round, [1]);
      return finish(round, creator);
    },
    check({ lost }, [creator, honest, second]) {
      const cheat = lost(creator) + lost(second);
      assert(cheat >= lost(honest) && cheat > 0n, "the cheat must lose at least as much as the honest backer");
      return `The cheating creator lost ${dollars(cheat)}, the honest backer ${dollars(lost(honest))}`;
    },
  },
  {
    name: "Attack 2: fake accounts",
    async play(round, [creator, honest, ...fakes]) {
      await back(round, honest, [0]);
      for (const fake of fakes) await back(round, fake, [1, 1, 1], "a fake account buys 3 tickets");
      await pick(round, [0]);
      return finish(round, creator);
    },
    check({ lost }, [, , ...fakes]) {
      const total = fakes.reduce((sum, fake) => sum + lost(fake), 0n);
      assert.equal(total, TICKET * 6n / 2n, "fake tickets must lose half");
      return `Six fake tickets lost ${dollars(total)}, half of their price`;
    },
  },
  {
    name: "Attack 3: copied ticket",
    async play(round, [creator, honest, copier]) {
      await back(round, honest, [3]);
      const { tickets: [{ seal }] } = await look(round);
      await buy(round, copier, [{ point: Buffer.from(seal.point), hidden: Buffer.from(seal.hidden) }], "buy an exact copy of a sealed ticket");
      await pick(round, [3]);
      return finish(round, creator);
    },
    check({ market, lost }, [, , copier]) {
      assert.equal(market.tickets[1].pick, null);
      assert.equal(lost(copier), TICKET / 2n, "the copy must lose half");
      return "The copy opened to nonsense and lost half";
    },
  },
];

async function playRound(world, { name, options, play, check }, people, log) {
  const round = await openRound(world, people[0], question(name, options), log);
  console.log(`Opened   ${name}`);
  const market = await play(round, people);
  const { payouts, returned, destroyed } = expected(market);
  const sum = (amounts) => amounts.reduce((total, amount) => total + amount, 0n);
  const staked = BigInt(market.tickets.length) * market.round.ticket;
  const balances = new Map(await Promise.all(people.map(async (key) => [key, await dollarsOf(world, key.publicKey())])));
  for (const [index, key] of people.entries()) {
    const mine = market.tickets.flatMap(({ who }, number) => (who === key.publicKey() ? [payouts[number] - market.round.ticket] : []));
    const own = index === 0 ? returned - market.round.prize : 0n;
    assert.equal(balances.get(key), FAUCET + sum(mine) + own, `${name}: person ${index + 1} has the wrong balance`);
  }
  const left = await dollarsOf(world, round.id);
  assert.equal(left, 0n, `${name}: the contract must end on zero`);
  assert.equal(sum(payouts) + returned + destroyed, market.round.prize + staked, `${name}: the money doesn't add up`);
  const what = check({ market, lost: (key) => FAUCET - balances.get(key) }, people);
  console.log(`Checked  ${name}`);
  report.rounds.push({ name, market: round.id, went_in: market.round.prize + staked, paid: sum(payouts), returned, destroyed, left, what });
  return { round: name, "went in": dollars(market.round.prize + staked), "to tickets": dollars(sum(payouts)), "to creator": dollars(returned), destroyed: dollars(destroyed), "contract left": dollars(left), result: what };
}

try {
  console.log(`${NAME}: five rounds on Stellar Testnet. This takes three to five minutes.`);
  await checkTestnet();
  const world = await connect();
  const log = report.transactions;
  console.log("Asking friendbot for test XLM, then making new accounts.");
  const funder = await friendbotAccount(log);
  const everyone = await createAccounts(funder, ROUNDS.length * PEOPLE, log, "450");
  await Promise.all(everyone.map((key) => world.token.send(key, "faucet", { to: key.publicKey() }, "get 1,000 test dollars", log)));
  const results = await Promise.allSettled(ROUNDS.map((plan, index) =>
    playRound(world, plan, everyone.slice(index * PEOPLE, (index + 1) * PEOPLE), log)));
  console.table(results.flatMap(({ value }) => value ?? []));
  const failed = results.filter(({ status }) => status === "rejected");
  if (failed.length) throw new AggregateError(failed.map(({ reason }) => reason), failed.map(({ reason }) => reason.message).join("; "));
  report.result = "PASS";
} catch (error) {
  report.result = "FAIL";
  report.failure = String(error.message ?? error);
  console.error("FAIL", error);
  process.exitCode = 1;
} finally {
  report.finishedAt = new Date().toISOString();
  await writeJson(output, report);
  console.log(`${report.result}. ${report.rounds.length} of ${ROUNDS.length} rounds, ${report.transactions.length} transactions, all saved to evidence/demo.json`);
}
