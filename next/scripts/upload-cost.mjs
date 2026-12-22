/** Prints what Testnet asks today for uploading each contract. Sends nothing. */
import { readFile } from "node:fs/promises";
import { Operation } from "@stellar/stellar-sdk";
import { checkTestnet, simulate, xlm } from "./testnet.mjs";

await checkTestnet();
const names = ["demo_token", "market", "desk"];
const rows = await Promise.all(names.map(async (name) => {
  const wasm = await readFile(new URL(`../target/wasm32v1-none/release/${name}.wasm`, import.meta.url));
  const { result } = await simulate(null, Operation.uploadContractWasm({ wasm }), name);
  return { contract: name, bytes: wasm.length, xlm: Number(xlm(result.minResourceFee)) };
}));
console.table(rows);
console.log(`Together: ${rows.reduce((sum, row) => sum + row.xlm, 0).toFixed(2)} XLM`);
