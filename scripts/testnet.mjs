import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  Account, Address, BASE_FEE, Contract, Keypair, Networks, TransactionBuilder, contract, nativeToScVal,
  rpc, scValToNative,
} from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const EXPLORER = "https://stellar.expert/explorer/testnet/tx/";
export const deploymentFile = new URL("../deployments/testnet.json", import.meta.url);
export const server = new rpc.Server(RPC_URL, { timeout: 20_000 });
export const jny = (amount) => BigInt(amount) * 10_000_000n;
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const address = (value) => new Address(
  typeof value === "string" ? value : value.publicKey(),
).toScVal();
export const amount = (value) => nativeToScVal(value, { type: "i128" });
export const tripId = (value) => nativeToScVal(value, { type: "u64" });
export const count = (value) => nativeToScVal(value, { type: "u32" });

export async function checkTestnet() {
  const network = await server.getNetwork();
  if (network.passphrase !== Networks.TESTNET || Number(network.protocolVersion) !== 30) {
    throw new Error("Expected Stellar Protocol 30 Testnet");
  }
}

export async function chainTime() {
  const ledger = await server.getLatestLedger();
  return Number(ledger.closeTime);
}

export async function waitUntil(timestamp) {
  const expires = Date.now() + Math.max(0, timestamp * 1000 - Date.now()) + 90_000;
  while (Date.now() < expires) {
    if (await chainTime() >= timestamp) return;
    await delay(2_000);
  }
  throw new Error("Testnet did not reach the trip deadline");
}

export async function readDeployment() {
  return JSON.parse(await readFile(deploymentFile, "utf8"));
}

export function encodeJson(data) {
  return JSON.stringify(data, (_, value) => typeof value === "bigint" ? value.toString() : value, 2);
}

export async function writeJson(file, data) {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, `${encodeJson(data)}\n`, "utf8");
  await rename(tmp, file);
}

export function receipt(label, hash, ledger) {
  return { label, hash, ledger: Number(ledger), explorer: `${EXPLORER}${hash}` };
}

export async function fundedAccount(label, evidence) {
  const key = Keypair.random();
  const publicKey = key.publicKey();
  const url = new URL(FRIENDBOT_URL);
  url.searchParams.set("addr", publicKey);
  for (let attempt = 0; attempt < 6; attempt++) {
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
    } catch (error) {
      if (attempt === 5) throw error;
      await delay(1_000 * 2 ** attempt);
      continue;
    }
    if (response.ok) {
      const body = await response.json();
      if (!body.successful || !body.hash) throw new Error(`Friendbot omitted the receipt for ${label}`);
      const record = receipt(`${label}: friendbot`, body.hash, 0);
      evidence.push(record);
      const tx = await server.pollTransaction(body.hash, { attempts: 12, sleepStrategy: () => 1500 });
      record.status = tx.status;
      if (tx.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
        throw new Error(`Friendbot transaction ${body.hash} ended with ${tx.status}`);
      }
      record.ledger = tx.ledger;
      return key;
    }
    if (response.status !== 429 && response.status < 500) {
      const body = await response.json().catch(() => ({}));
      throw new Error(`Friendbot rejected ${label} (HTTP ${response.status}): ${body.detail ?? ""}`);
    }
    await delay(1_000 * 2 ** attempt);
  }
  throw new Error(`Friendbot could not fund ${label}`);
}

async function build(key, operation) {
  const account = key
    ? await server.getAccount(key.publicKey())
    : new Account(contract.NULL_ACCOUNT, "0");
  return new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(operation)
    .setTimeout(90)
    .build();
}

export async function simulate(key, operation) {
  return server.simulateTransaction(await build(key, operation));
}

export async function submit(key, operation, label, evidence) {
  const unsigned = await build(key, operation);
  const simulation = await server.simulateTransaction(unsigned);
  if (!rpc.Api.isSimulationSuccess(simulation)) {
    throw new Error(`${label}: ${simulation.error ?? "simulation did not succeed"}`);
  }
  // TTL can drop across the threshold between simulation and inclusion.
  const resourceFee = simulation.transactionData.build().resourceFee;
  simulation.transactionData.setResourceFee(resourceFee + 50_000n);
  const tx = rpc.assembleTransaction(unsigned, simulation).build();
  tx.sign(key);
  const hash = Buffer.from(tx.hash()).toString("hex");
  const sent = await server.sendTransaction(tx);
  if (sent.status !== "PENDING" && sent.status !== "DUPLICATE") {
    throw new Error(`${label}: submit ${sent.status} (${hash}) ${sent.errorResult?.result.type ?? ""}`);
  }
  const record = receipt(label, hash, 0);
  record.status = "PENDING";
  evidence.push(record);
  const result = await server.pollTransaction(hash, { attempts: 25, sleepStrategy: () => 1500 });
  record.status = result.status;
  if (result.status !== rpc.Api.GetTransactionStatus.NOT_FOUND) record.ledger = result.ledger;
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`${label}: ${result.status} (${hash})`);
  }
  return result.returnValue;
}

export function invoke(id, method, ...args) {
  return new Contract(id).call(method, ...args);
}

export async function read(key, id, method, ...args) {
  const result = await simulate(key, invoke(id, method, ...args));
  if (!rpc.Api.isSimulationSuccess(result) || !result.result) {
    throw new Error(`${method}: ${result.error ?? "simulation returned no result"}`);
  }
  return scValToNative(result.result.retval);
}

export async function makeTrip(organizer, operator, config, options, evidence) {
  const { quote, capacity, lockTime, deadline, title } = options;
  const id = await submit(organizer, invoke(
    config.jitney.id, "create_trip", address(organizer), address(operator),
    address(config.token.id), amount(quote), count(capacity), tripId(lockTime),
    tripId(deadline), nativeToScVal(title),
  ), `${title}: create_trip`, evidence);
  return scValToNative(id);
}

export async function tripEvents({ id, ledger }, number) {
  const health = await server.getHealth();
  const filters = [{
    type: "contract", contractIds: [id],
    topics: [[nativeToScVal("jitney", { type: "symbol" }).toXdr("base64"), "*", tripId(number).toXdr("base64")]],
  }];
  const limit = 100;
  const events = [];
  let page = await server.getEvents({ filters, startLedger: Math.max(ledger, health.oldestLedger), limit });
  while (true) {
    for (const event of page.events) {
      events.push({
        name: scValToNative(event.topic[1]),
        data: scValToNative(event.value),
        hash: event.txHash,
        ledger: event.ledger,
        explorer: `${EXPLORER}${event.txHash}`,
      });
    }
    if (page.events.length < limit) return events;
    page = await server.getEvents({ filters, cursor: page.cursor, limit });
  }
}
