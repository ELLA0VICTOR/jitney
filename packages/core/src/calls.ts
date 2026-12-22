/** Sends one contract call and waits until Testnet confirms it. The app and the scripts share it. */
import { BASE_FEE, TransactionBuilder, rpc, scValToNative } from "@stellar/stellar-sdk";
import type { FeeBumpTransaction, Transaction, xdr } from "@stellar/stellar-sdk";
import { ContractError, contractErrorCode } from "./errors.ts";
import { prepareCall } from "./fees.ts";
import type { SteadyServer } from "./server.ts";

const SECONDS_TO_SEND = 90;
const TRIES = 7;
const LONGEST_PAUSE = 6_000;

export interface Signer {
  address: string;
  sign<T extends Transaction | FeeBumpTransaction>(tx: T): Promise<T>;
}

export interface Sent {
  hash: string;
  ledger: number;
  /** What the network took, in stroops. */
  fee: bigint;
  value: xdr.ScVal | undefined;
}

export interface CallOptions {
  server: SteadyServer;
  passphrase: string;
  signer: Signer;
  /** A function is asked again for every attempt, for calls with times in them that would be late by then. */
  operation: xdr.Operation | (() => xdr.Operation);
  /** Called with the transaction's hash as soon as there is one, before it is confirmed. */
  onHash?: ((hash: string) => void) | undefined;
  /** Gets the most the network can take, in stroops. Resolves to false to stop. */
  approveFee?: ((mostFee: bigint) => Promise<boolean>) | undefined;
}

export class Declined extends Error {
  constructor() { super("Nothing was sent."); }
}

/** The transaction ran and changed nothing. */
class Failed extends Error {}

export async function simulateCall(
  { server, passphrase, operation }: Pick<CallOptions, "server" | "passphrase"> & { operation: xdr.Operation }, address: string,
): Promise<{ tx: Transaction; simulation: rpc.Api.SimulateTransactionSuccessResponse }> {
  const tx = new TransactionBuilder(await server.getAccount(address), { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(operation).setTimeout(SECONDS_TO_SEND).build();
  const simulation = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(simulation)) {
    const code = contractErrorCode(simulation.error);
    throw code === undefined ? new Error(simulation.error) : new ContractError(code);
  }
  return { tx, simulation };
}

/** Finds the contract's own error in the notes of a failed transaction. */
function codeIn(events: xdr.DiagnosticEvent[] = []): number | undefined {
  for (const { event } of events) {
    const [kind, detail] = event.body.v0.topics;
    if (kind?.type === "scvSymbol" && scValToNative(kind) === "error"
      && detail?.type === "scvError" && detail.error.type === "sceContract") return detail.error.contractCode;
  }
  return undefined;
}

async function confirm(server: SteadyServer, hash: string): Promise<Sent> {
  const result = await server.pollTransaction(hash, { attempts: SECONDS_TO_SEND + 10, sleepStrategy: () => 1_000 });
  if (result.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
    throw new Error("Testnet has not confirmed this yet. Open the transaction to see whether it went through.");
  }
  server.sawLedger(result.ledger);
  if (result.status === rpc.Api.GetTransactionStatus.FAILED) {
    const code = codeIn(result.diagnosticEventsXdr);
    throw code === undefined ? new Failed("Testnet ran this and it changed nothing. Try again.") : new ContractError(code);
  }
  return { hash, ledger: result.ledger, fee: result.resultXdr.feeCharged, value: result.returnValue };
}

async function sendOnce(options: CallOptions): Promise<Sent> {
  const { server, passphrase, signer, onHash, approveFee } = options;
  const operation = typeof options.operation === "function" ? options.operation() : options.operation;
  const { tx, simulation } = await simulateCall({ server, passphrase, operation }, signer.address);
  const { call, mostFee, wrap } = prepareCall(tx, simulation, passphrase);
  if (approveFee && !(await approveFee(mostFee))) throw new Declined();
  const signed = await signer.sign(call);
  const ready = wrap ? await signer.sign(wrap(signer.address, signed)) : signed;
  const sent = await server.sendTransaction(ready);
  if (sent.status === "TRY_AGAIN_LATER") throw new Failed("Testnet is busy. Try again.");
  if (sent.status === "ERROR") {
    const reason = sent.errorResult?.result.type ?? "";
    if (/badseq/i.test(reason)) throw new Failed("Testnet was a step behind. Try again.");
    throw new Error(/insufficient/i.test(reason)
      ? "This account doesn't have enough test XLM for the network fee." : `Testnet didn't accept this (${reason}).`);
  }
  onHash?.(sent.hash);
  return confirm(server, sent.hash);
}

/**
 * Two people buying in the same ledger want the same place in the list, and one of them fails.
 * Trying again with fresh data is the right answer, after a random pause so they don't meet again. A refusal by a contract is never repeated.
 */
export async function sendCall(options: CallOptions): Promise<Sent> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await sendOnce(options);
    } catch (error) {
      if (!(error instanceof Failed) || attempt === TRIES) throw error;
      if (attempt > 1) await new Promise((resolve) => setTimeout(resolve, Math.random() * LONGEST_PAUSE));
    }
  }
}
