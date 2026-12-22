/**
 * Keeps the contracts and our sample questions readable. Testnet forgets stored data after about a
 * week unless somebody pays to keep it, and anyone may pay. `npm run extend -- 2027-01-24` keeps
 * everything until that day. `--dry` only prints the price.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Address, BASE_FEE, Networks, Operation, SorobanDataBuilder, TransactionBuilder, rpc, xdr } from "@stellar/stellar-sdk";
import { prepareCall, readMarkets, storageKey } from "../packages/core/src/index.ts";
import { deployer } from "./deployer.mjs";
import { deploymentFile } from "./play.mjs";
import { checkTestnet, send, server, writeJson, xlm } from "./testnet.mjs";

const DEFAULT_DAY = "2027-01-24";
const LEDGERS_A_DAY = 17_280;
const AT_ONCE = 40;
const dry = process.argv.includes("--dry");
const day = process.argv.slice(2).find((text) => /^\d{4}-\d\d-\d\d$/.test(text)) ?? DEFAULT_DAY;

const samplesFile = new URL("../deployments/samples.json", import.meta.url);
const output = fileURLToPath(new URL("../evidence/extend.json", import.meta.url));
const stored = (contract, key) => xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
  contract: new Address(contract).toScAddress(), key, durability: xdr.ContractDataDurability.persistent,
}));
const instance = (contract) => stored(contract, xdr.ScVal.scvLedgerKeyContractInstance());
const code = (hash) => xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: Buffer.from(hash, "hex") }));
const range = (count) => Array.from({ length: count }, (_, index) => index);

/** Everything the app reads: the contracts, the factory's list and each sample question. */
async function wanted() {
  const { token, desk, market } = JSON.parse(await readFile(deploymentFile, "utf8"));
  const samples = await readMarkets(server, JSON.parse(await readFile(samplesFile, "utf8")).markets);
  const lists = [...new Set(samples.map(({ round }) => round.creator))]
    .flatMap((creator) => [storageKey("Rounds", creator), ...range(20).map((number) => storageKey("Round", creator, number))]);
  return [
    ...[token.wasmHash, desk.wasmHash, market.wasmHash].map(code), instance(token.id), instance(desk.id),
    ...range(400).map((number) => stored(desk.id, storageKey("Market", number))), ...lists.map((key) => stored(desk.id, key)),
    ...samples.flatMap(({ id, state }) => [
      instance(id), stored(id, storageKey("Texts")), stored(token.id, storageKey("Balance", id)),
      ...range(state.answers).flatMap((number) => [stored(id, storageKey("Answer", number)), stored(id, storageKey("Heat", number))]),
      ...range(state.tickets).map((number) => stored(id, storageKey("Ticket", number))),
    ]),
  ];
}

/** The ones that exist and would be gone before `until`. */
async function short(keys, until) {
  const found = [];
  for (let start = 0; start < keys.length; start += 200) {
    const { entries } = await server.getLedgerEntries(...keys.slice(start, start + 200));
    found.push(...entries.filter(({ liveUntilLedgerSeq }) => liveUntilLedgerSeq && liveUntilLedgerSeq < until).map(({ key }) => key));
  }
  return found;
}

async function build(source, keys, extendTo) {
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.extendFootprintTtl({ extendTo }))
    .setSorobanData(new SorobanDataBuilder().setReadOnly(keys).build()).setTimeout(90).build();
  const simulation = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(simulation)) throw new Error(simulation.error);
  return { tx, simulation };
}

await checkTestnet();
const evidence = [];
const { sequence, closeTime } = await server.getLatestLedger();
const extendTo = Math.ceil((Date.parse(`${day}T23:59:59Z`) / 1_000 - Number(closeTime)) / 86_400 * LEDGERS_A_DAY);
if (extendTo <= 0) throw new Error("That day has passed");
const keys = await short(await wanted(), sequence + extendTo);
// Code is by far the dearest, so each piece goes alone.
const isCode = (key) => key.type === "contractCode";
const rest = keys.filter((key) => !isCode(key));
const groups = [...keys.filter(isCode).map((key) => [key]),
  ...range(Math.ceil(rest.length / AT_ONCE)).map((index) => rest.slice(index * AT_ONCE, (index + 1) * AT_ONCE))];
console.log(`${keys.length} entries would be gone before ${day}. Keeping them takes ${groups.length} transactions.`);
if (groups.length) {
  const poor = await deployer(0, evidence);
  let price = 0;
  for (const group of groups) {
    const { simulation } = await build(await server.getAccount(poor.publicKey()), group, extendTo);
    price += Number(xlm(simulation.minResourceFee));
  }
  console.log(`Price today: ${price.toFixed(2)} test XLM.`);
  if (!dry) {
    const payer = await deployer(price * 1.2, evidence);
    for (const [index, group] of groups.entries()) {
      const { tx, simulation } = await build(await server.getAccount(payer.publicKey()), group, extendTo);
      const { call, wrap } = prepareCall(tx, simulation, Networks.TESTNET);
      call.sign(payer);
      const ready = wrap ? wrap(payer.publicKey(), call) : call;
      if (wrap) ready.sign(payer);
      await send(ready, `keep ${isCode(group[0]) ? "contract code" : `${group.length} entries`} until ${day}`, evidence);
      console.log(`${index + 1} of ${groups.length}: ${evidence.at(-1).feeXlm} XLM`);
    }
    await writeJson(output, { until: day, entries: keys.length, transactions: evidence });
  }
}
