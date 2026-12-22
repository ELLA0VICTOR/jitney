/**
 * Test money for the accounts in this browser. Friendbot hands out 10,000 test XLM to one account,
 * and that account shares it with the others, so nobody waits for friendbot more than once.
 */
import type { Signer } from "@market/core";
import { Asset, Keypair, Operation, TransactionBuilder, rpc, xdr } from "@stellar/stellar-sdk";
import { FRIENDBOT_URL, PASSPHRASE, server } from "./config.ts";

export type Say = (line: string) => void;
const XLM = 10_000_000n;
/** Opening a question can cost a few hundred XLM at Testnet's present prices, and a ticket about 17. */
const LOW = 700n * XLM;
const SHARE = 2_500n * XLM;
const TRIES = 3;
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function xlmOf(addresses: string[]): Promise<bigint[]> {
  const keys = addresses.map((address) => xdr.LedgerKey.account(
    new xdr.LedgerKeyAccount({ accountId: Keypair.fromPublicKey(address).xdrPublicKey() })));
  const { entries } = await server.getLedgerEntries(...keys);
  const found = new Map(entries.map(({ key, val }) =>
    [key.toXdr("base64"), val.type === "account" ? val.value.balance : 0n]));
  return keys.map((key) => found.get(key.toXdr("base64")) ?? 0n);
}

/** Asks friendbot for a new account. It never hangs: every try has a limit, and the last one explains itself. */
export async function friendbot(address: string, say: Say): Promise<void> {
  const url = new URL(FRIENDBOT_URL);
  url.searchParams.set("addr", address);
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      const body = await response.json().catch(() => ({})) as { hash?: string };
      if (response.ok && body.hash) {
        const result = await server.pollTransaction(body.hash, { attempts: 25, sleepStrategy: () => 800 });
        if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) return server.sawLedger(result.ledger);
      }
    } catch { /* A dropped answer can still have worked, so the balance decides. */ }
    if ((await xlmOf([address]))[0]) return;
    if (attempt === TRIES) throw new Error("Friendbot, the service that hands out test XLM, isn't answering. Nothing was spent. Try again in a minute.");
    say(`Friendbot didn't answer. Asking again, try ${attempt + 1} of ${TRIES}.`);
    await delay(1_500 * attempt);
  }
}

/** Classic operations, such as sharing XLM between accounts, confirmed before it returns. */
export async function send(source: Keypair | Signer, operations: xdr.Operation[]) {
  const builder = new TransactionBuilder(await server.getAccount(source instanceof Keypair ? source.publicKey() : source.address), {
    fee: "1000", networkPassphrase: PASSPHRASE,
  });
  operations.forEach((operation) => builder.addOperation(operation));
  const tx = builder.setTimeout(90).build();
  if (source instanceof Keypair) tx.sign(source); else await source.sign(tx);
  const { hash, status } = await server.sendTransaction(tx);
  if (status === "ERROR") throw new Error("Testnet didn't accept the transfer of test XLM. Try again.");
  const result = await server.pollTransaction(hash, { attempts: 60, sleepStrategy: () => 800 });
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error("Testnet didn't confirm the transfer of test XLM. Try again.");
  server.sawLedger(result.ledger);
}

const amount = (stroops: bigint) => (Number(stroops) / 1e7).toFixed(7);

/** Gives every demo account enough test XLM for network fees. The first one is the purse. */
export async function fundDemo([purse, ...others]: [Keypair, ...Keypair[]], say: Say): Promise<void> {
  const [mine = 0n, ...theirs] = await xlmOf([purse, ...others].map((key) => key.publicKey()));
  const short = others.filter((_, index) => (theirs[index] ?? 0n) < LOW);
  const needs = LOW + BigInt(short.length) * SHARE;
  if (mine === 0n) {
    say("Asking friendbot for test XLM. This takes about 6 seconds.");
    await friendbot(purse.publicKey(), say);
  } else if (mine < needs) {
    say("Your demo accounts are running low, so friendbot is adding more test XLM. This takes about 12 seconds.");
    const helper = Keypair.random();
    await friendbot(helper.publicKey(), say);
    await send(helper, [Operation.accountMerge({ destination: purse.publicKey() })]);
  }
  if (!short.length) return;
  say("Sharing it between your demo accounts. This takes about 6 seconds.");
  await send(purse, short.map((key) => {
    const destination = key.publicKey();
    return theirs[others.indexOf(key)]
      ? Operation.payment({ destination, amount: amount(SHARE), asset: Asset.native() })
      : Operation.createAccount({ destination, startingBalance: amount(SHARE) });
  }));
}
