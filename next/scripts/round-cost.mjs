/** Prints what Testnet asks today for the calls in a round. Uses one throwaway account. */
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Client as DeskClient } from "../packages/bindings/desk.ts";
import { Client as TokenClient } from "../packages/bindings/demo-token.ts";
import { Client as MarketClient } from "../packages/bindings/market.ts";
import { publicKey, seal, toScalar } from "../packages/core/src/index.ts";
import { deployer } from "./deployer.mjs";
import { deploymentFile } from "./deploy.mjs";
import { UNIT, caller, chainTime, checkTestnet, createAccounts, simulate, xlm } from "./testnet.mjs";

await checkTestnet();
const deployment = JSON.parse(await readFile(deploymentFile, "utf8"));
const token = caller(TokenClient, deployment.token.id);
const desk = caller(DeskClient, deployment.desk.id);
const log = [];
const [who] = await createAccounts(await deployer(600, log), 1, log, "600");
const me = who.publicKey();
const rows = [];
const cost = async (label, contract, method, args) => {
  const { result } = await simulate(me, contract.operation(method, args), label);
  rows.push({ call: label, xlm: Number(xlm(result.minResourceFee)) });
};

await cost("faucet, first time", token, "faucet", { to: me });
await token.send(who, "faucet", { to: me }, "faucet", log);
const now = await chainTime();
const secret = toScalar(randomBytes(48));
const terms = (answers, days) => {
  const step = days ? days * 21_600 : 60;
  return {
    question: "Which of these should a corner shop in Lagos try first?",
    about: "A few plain sentences that say what the creator wants to know and how the answer will be used.",
    creator_name: "Sample creator", kind: "Business", photo: "cart",
    key: Buffer.from(publicKey(secret)), nonce: randomBytes(32),
    answers: Array.from({ length: answers }, (_, index) => ({
      title: `Opening answer number ${index + 1}`, why: "One sentence that says why this one is worth backing.", payee: undefined,
    })),
    ticket: 5n * UNIT, prize: 200n * UNIT, grant: 0n,
    closes: [1, 2, 3].map((part) => BigInt(now + part * step)), decide_by: BigInt(now + 4 * step + 60),
  };
};
for (const [answers, days] of [[4, 0], [8, 0], [8, 7], [8, 30]]) {
  await cost(`open, ${answers} answers, ${days ? `${days} days` : "demo length"}`, desk, "open", { creator: me, terms: terms(answers, days) });
}
const id = await desk.send(who, "open", { creator: me, terms: terms(4, 0) }, "open", log);
const market = caller(MarketClient, id);
const sealed = () => {
  const { point, hidden } = seal({ roundKey: publicKey(secret), market: id, buyer: me }, 1);
  return { point: Buffer.from(point), hidden: Buffer.from(hidden) };
};
for (const count of [1, 5, 20]) {
  await cost(`back, ${count} tickets`, market, "back", { who: me, seals: Array.from({ length: count }, sealed) });
}
await cost("add an answer", market, "add", { by: me, title: "A new answer", why: "It costs one open ticket." });
console.table(rows);
