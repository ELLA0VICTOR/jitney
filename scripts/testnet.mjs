import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  Account, BASE_FEE, Contract, Keypair, Networks, Operation, TransactionBuilder, contract, rpc, scValToNative,
} from "@stellar/stellar-sdk";
import { ContractError, sendCall, simulateCall, steadyServer } from "../packages/core/src/index.ts";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const EXPLORER = "https://stellar.expert/explorer/testnet/tx/";
export const UNIT = 10_000_000n;
export const server = steadyServer(RPC_URL);
export const xlm = (stroops) => (Number(stroops) / 1e7).toFixed(2);
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function checkTestnet() {
  const network = await server.getNetwork();
  if (network.passphrase !== Networks.TESTNET) throw new Error("This script only runs on Stellar Testnet");
}

export async function chainTime() {
  return Number((await server.getLatestLedger()).closeTime);
}

export async function waitUntil(time, reason) {
  const seconds = time - await chainTime();
  if (seconds > 0) console.log(`Waiting about ${seconds} s: ${reason}`);
  const deadline = Date.now() + Math.max(0, seconds) * 1000 + 120_000;
  while (Date.now() < deadline) {
    const left = time - await chainTime();
    if (left <= 0) return;
    await delay(Math.min(Math.max(left * 1000, 1_500), 10_000));
  }
  throw new Error(`Testnet did not reach ${time}: ${reason}`);
}

export async function writeJson(file, data) {
  await mkdir(dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  const text = JSON.stringify(data, (_, value) => (typeof value === "bigint" ? value.toString() : value), 2);
  await writeFile(temporary, `${text}\n`, "utf8");
  await rename(temporary, file);
}

/** What an account holds, in stroops. Zero if it doesn't exist. */
export async function balanceOf(address) {
  try {
    return BigInt((await server.getAccountEntry(address)).balance);
  } catch (error) {
    if (/not found/i.test(error.message)) return 0n;
    throw error;
  }
}

/** Gets a new account 10,000 XLM from friendbot. */
export async function friendbotAccount(evidence, key = Keypair.random()) {
  const url = new URL(FRIENDBOT_URL);
  url.searchParams.set("addr", key.publicKey());
  let problem = "";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (attempt) await delay(1_000 * 2 ** attempt);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      const body = await response.json().catch(() => ({}));
      if (response.ok && body.hash) {
        const result = await server.pollTransaction(body.hash, { attempts: 20, sleepStrategy: () => 1_000 });
        if (result.status === "SUCCESS") {
          server.sawLedger(result.ledger);
          evidence.push(record("friendbot funds one account", body.hash, result.ledger));
          return key;
        }
        problem = `transaction ${result.status}`;
      } else problem = `HTTP ${response.status}`;
    } catch (error) {
      problem = error.message;
    }
  }
  throw new Error(`Friendbot could not fund an account: ${problem}`);
}

/** Moves everything these accounts hold into one account and closes them. */
export async function mergeAccounts(keys, target, evidence) {
  const builder = new TransactionBuilder(await server.getAccount(target.publicKey()), {
    fee: (Number(BASE_FEE) * 10).toString(), networkPassphrase: Networks.TESTNET,
  });
  for (const key of keys) {
    builder.addOperation(Operation.accountMerge({ source: key.publicKey(), destination: target.publicKey() }));
  }
  const tx = builder.setTimeout(90).build();
  tx.sign(target, ...keys);
  await send(tx, `move ${keys.length} friendbot accounts into one`, evidence);
}

/** Creates accounts in one transaction. Each new account signs nothing and gets `lumens` XLM. */
export async function createAccounts(source, count, evidence, lumens = "100") {
  const keys = Array.from({ length: count }, () => Keypair.random());
  const builder = new TransactionBuilder(await server.getAccount(source.publicKey()), {
    fee: (Number(BASE_FEE) * 10).toString(), networkPassphrase: Networks.TESTNET,
  });
  for (const key of keys) {
    builder.addOperation(Operation.createAccount({ destination: key.publicKey(), startingBalance: lumens }));
  }
  const tx = builder.setTimeout(90).build();
  tx.sign(source);
  await send(tx, `create ${count} accounts`, evidence);
  return keys;
}

function record(label, hash, ledger, fee) {
  return { label, hash, ledger, ...(fee && { feeXlm: xlm(fee) }), explorer: `${EXPLORER}${hash}` };
}

export async function send(tx, label, evidence) {
  const hash = Buffer.from(tx.hash()).toString("hex");
  const sent = await server.sendTransaction(tx);
  if (sent.status !== "PENDING" && sent.status !== "DUPLICATE") {
    throw new Error(`${label}: ${sent.status} (${hash}) ${sent.errorResult?.toXdr("base64") ?? ""}`);
  }
  const result = await server.pollTransaction(hash, { attempts: 45, sleepStrategy: () => 1_000 });
  const entry = record(label, hash, result.ledger ?? 0, result.resultXdr?.feeCharged);
  if (result.status !== "SUCCESS") {
    evidence.push({ ...entry, status: result.status });
    const failure = new Error(`${label}: ${result.status} (${hash}) ${result.resultXdr?.toXdr("base64") ?? ""}`);
    failure.retry = result.status === "FAILED";
    throw failure;
  }
  evidence.push(entry);
  server.sawLedger(result.ledger);
  return result;
}

/** An account that exists on every network and signs nothing. Enough to ask what a call would cost. */
const NOBODY = contract.NULL_ACCOUNT;

export async function simulate(address, operation, label) {
  try {
    if (address) return (await simulateCall({ server, passphrase: Networks.TESTNET, operation }, address)).simulation;
    const tx = new TransactionBuilder(new Account(NOBODY, "0"), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(operation).setTimeout(90).build();
    const simulation = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(simulation)) throw new Error(simulation.error);
    return simulation;
  } catch (error) {
    if (!(error instanceof ContractError)) error.message = `${label}: ${error.message}`;
    throw error;
  }
}

export const signerFor = (key) => ({ address: key.publicKey(), sign: async (tx) => { tx.sign(key); return tx; } });

export async function submit(key, operation, label, evidence) {
  try {
    const sent = await sendCall({ server, passphrase: Networks.TESTNET, signer: signerFor(key), operation });
    evidence.push(record(label, sent.hash, sent.ledger, sent.fee));
    return sent;
  } catch (error) {
    if (!(error instanceof ContractError)) error.message = `${label}: ${error.message}`;
    throw error;
  }
}

/** Calls contracts with plain JavaScript values, using the types in the generated clients. */
export function caller(Client, contractId) {
  const { spec } = new Client({ contractId, networkPassphrase: Networks.TESTNET, rpcUrl: RPC_URL });
  const operation = (method, args) => new Contract(contractId).call(method, ...spec.funcArgsToScVals(method, args));
  const plain = (method, value) => {
    const output = spec.funcResToNative(method, value);
    return output && typeof output.unwrap === "function" ? output.unwrap() : output;
  };
  return {
    id: contractId,
    spec,
    operation,
    async read(method, args = {}) {
      const { result } = await simulate(null, operation(method, args), method);
      return plain(method, result.retval);
    },
    /** `args` can be a function, which is asked again for every attempt. */
    async send(key, method, args, label, evidence) {
      const { value } = await submit(key, typeof args === "function" ? () => operation(method, args()) : operation(method, args), label, evidence);
      return plain(method, value);
    },
    async refused(address, method, args, label) {
      try {
        await simulate(address, operation(method, args), label);
      } catch (error) {
        if (error instanceof ContractError) return error.code;
        throw error;
      }
      throw new Error(`${label}: the contract accepted it`);
    },
  };
}

export { scValToNative };
