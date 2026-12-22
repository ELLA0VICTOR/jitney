/**
 * Puts the test dollar, the market code and the factory on Testnet and tells the app where they
 * are. If Testnet is reset, `npm run deploy` does everything again. None of them has an owner.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Address, Networks, Operation, nativeToScVal, scValToNative } from "@stellar/stellar-sdk";
import { deployer } from "./deployer.mjs";
import { balanceOf, checkTestnet, simulate, submit, writeJson, xlm } from "./testnet.mjs";

export const deploymentFile = fileURLToPath(new URL("../deployments/testnet.json", import.meta.url));
const release = new URL("../target/wasm32v1-none/release/", import.meta.url);
const CONTRACTS = ["demo_token", "market", "desk"];
/** Creating the two contracts and small fees, on top of the uploads. */
const EXTRA = 400;

const wasmOf = (name) => readFile(new URL(`${name}.wasm`, release));

async function uploadCost() {
  const costs = await Promise.all(CONTRACTS.map(async (name) => {
    const { result } = await simulate(null, Operation.uploadContractWasm({ wasm: await wasmOf(name) }), name);
    return Number(xlm(result.minResourceFee));
  }));
  return costs.reduce((sum, cost) => sum + cost, 0) * 1.15 + EXTRA;
}

async function upload(key, name, evidence) {
  const wasm = await wasmOf(name);
  const { value } = await submit(key, Operation.uploadContractWasm({ wasm }), `upload the ${name} code`, evidence);
  console.log(`Uploaded ${name}, ${wasm.length} bytes, for ${evidence.at(-1).feeXlm} XLM: ${evidence.at(-1).hash}`);
  return Buffer.from(scValToNative(value));
}

async function create(key, name, wasmHash, constructorArgs, evidence) {
  const operation = Operation.createCustomContract({
    address: new Address(key.publicKey()), wasmHash, constructorArgs,
  });
  const { value } = await submit(key, operation, `create the ${name}`, evidence);
  console.log(`Created the ${name} for ${evidence.at(-1).feeXlm} XLM: ${scValToNative(value)}`);
  return { id: scValToNative(value), wasmHash: wasmHash.toString("hex") };
}

/** `spare` is how many XLM the caller needs left over afterwards. */
export async function deployContracts(spare = 0) {
  const evidence = [];
  const key = await deployer(await uploadCost() + spare, evidence);
  const before = await balanceOf(key.publicKey());
  // The smallest one goes first. If Testnet refuses it, nothing else is sent.
  const token = await create(key, "token", await upload(key, "demo_token", evidence), [], evidence);
  const market = await upload(key, "market", evidence);
  const desk = await create(key, "factory", await upload(key, "desk", evidence), [
    nativeToScVal(market), new Address(token.id).toScVal(),
  ], evidence);
  const deployment = {
    network: "testnet", networkPassphrase: Networks.TESTNET,
    token, desk, market: { wasmHash: market.toString("hex") },
    startLedger: evidence.at(-1).ledger,
    spentXlm: xlm(before - await balanceOf(key.publicKey())),
    transactions: evidence,
  };
  await writeJson(deploymentFile, deployment);
  return deployment;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await checkTestnet();
  const { token, desk, spentXlm } = await deployContracts();
  console.log(`Done for ${spentXlm} XLM. Test dollar ${token.id}, factory ${desk.id}. Saved to deployments/testnet.json`);
}
