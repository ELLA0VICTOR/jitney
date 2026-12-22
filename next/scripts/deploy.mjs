import { readFile } from "node:fs/promises";
import { Address, Networks, Operation, nativeToScVal, scValToNative } from "@stellar/stellar-sdk";
import { submit } from "./testnet.mjs";

const release = new URL("../target/wasm32v1-none/release/", import.meta.url);

async function upload(key, name, evidence) {
  const wasm = await readFile(new URL(`${name}.wasm`, release));
  const { value } = await submit(key, Operation.uploadContractWasm({ wasm }), `upload the ${name} code`, evidence);
  return Buffer.from(scValToNative(value));
}

async function create(key, name, wasmHash, constructorArgs, evidence) {
  const operation = Operation.createCustomContract({
    address: new Address(key.publicKey()), wasmHash, constructorArgs,
  });
  const { value } = await submit(key, operation, `create the ${name}`, evidence);
  return { id: scValToNative(value), wasmHash: wasmHash.toString("hex") };
}

/** Puts the token, the market code and the factory on Testnet. None of them has an owner. */
export async function deployContracts(key, evidence) {
  const token = await create(key, "token", await upload(key, "demo_token", evidence), [], evidence);
  const market = await upload(key, "market", evidence);
  const desk = await create(key, "factory", await upload(key, "desk", evidence), [
    nativeToScVal(market), new Address(token.id).toScVal(),
  ], evidence);
  return {
    network: "testnet", networkPassphrase: Networks.TESTNET,
    token, desk, market: { wasmHash: market.toString("hex") }, startLedger: evidence.at(-1).ledger,
  };
}
