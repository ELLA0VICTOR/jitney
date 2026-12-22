/** The account that pays for deploying. Testnet money only. Its key stays in a file git ignores. */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Keypair } from "@stellar/stellar-sdk";
import { balanceOf, friendbotAccount, mergeAccounts, xlm } from "./testnet.mjs";

const folder = new URL("../.secrets/", import.meta.url);
const file = new URL("deployer.json", folder);
const FRIENDBOT_GIVES = 10_000;
/** Left over for the fees of the merge itself. */
const MARGIN = 50;

async function key() {
  try {
    return Keypair.fromSecret(JSON.parse(await readFile(file, "utf8")).secret);
  } catch (error) {
    // The cause stays out of the message, because it could quote the key.
    // eslint-disable-next-line preserve-caught-error
    if (error.code !== "ENOENT") throw new Error("The deployer file could not be read");
    return undefined;
  }
}

/** Returns the deployer with at least `need` XLM, asking friendbot for no more accounts than that takes. */
export async function deployer(need, evidence) {
  let owner = await key();
  if (!owner || await balanceOf(owner.publicKey()) === 0n) {
    owner ??= Keypair.random();
    await mkdir(folder, { recursive: true });
    await writeFile(file, JSON.stringify({ secret: owner.secret() }), { mode: 0o600 });
    await friendbotAccount(evidence, owner);
  }
  const has = Number(xlm(await balanceOf(owner.publicKey())));
  const more = Math.max(0, Math.ceil((need + MARGIN - has) / FRIENDBOT_GIVES));
  console.log(`The deployer has ${has} XLM and needs ${Math.ceil(need)}. Asking friendbot for ${more} more accounts.`);
  const extra = [];
  for (let index = 0; index < more; index += 1) extra.push(await friendbotAccount(evidence));
  if (extra.length) await mergeAccounts(extra, owner, evidence);
  return owner;
}
