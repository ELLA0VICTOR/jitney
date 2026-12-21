import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Address, Networks, Operation, scValToNative } from "@stellar/stellar-sdk";
import {
  checkTestnet, deploymentFile, fundedAccount, RPC_URL, submit, writeJson,
} from "./testnet.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const output = new URL("../target/wasm32v1-none/release/", import.meta.url);

export function stellar(...args) {
  const processResult = spawnSync("stellar", args, { cwd: root, stdio: "inherit" });
  if (processResult.error) throw processResult.error;
  if (processResult.status !== 0) throw new Error(`stellar ${args.join(" ")} exited ${processResult.status}`);
}

async function deployContract(key, name, evidence) {
  const wasm = await readFile(new URL(`${name}.wasm`, output));
  const uploaded = await submit(
    key, Operation.uploadContractWasm({ wasm }), `${name}: upload wasm`, evidence,
  );
  const hash = Buffer.from(scValToNative(uploaded));
  const deployed = await submit(key, Operation.createCustomContract({
    address: new Address(key.publicKey()),
    wasmHash: hash,
  }), `${name}: deploy`, evidence);
  const { ledger, hash: transaction } = evidence.at(-1);
  return { id: scValToNative(deployed), wasmHash: hash.toString("hex"), ledger, transaction };
}

export async function deploy() {
  await checkTestnet();
  stellar("contract", "build", "--locked");
  const transactions = [];
  const deployer = await fundedAccount("Deployer", transactions);
  const token = await deployContract(deployer, "demo_token", transactions);
  const jitney = await deployContract(deployer, "jitney", transactions);
  const config = {
    network: "testnet", rpcUrl: RPC_URL, networkPassphrase: Networks.TESTNET,
    timestamp: new Date().toISOString(), token, jitney, transactions,
  };
  await writeJson(fileURLToPath(deploymentFile), config);
  console.log(`JNY ${token.id}\nJitney ${jitney.id}`);
  return config;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await deploy();
}
