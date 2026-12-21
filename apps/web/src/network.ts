import {
  BASE_FEE, Contract, Networks, Transaction, TransactionBuilder, nativeToScVal,
  rpc, scValToNative, type xdr,
} from "@stellar/stellar-sdk";
import { Client as JitneyClient } from "@jitney/bindings/jitney";
import { Client as TokenClient } from "@jitney/bindings/demo-token";
import rawDeployment from "../../../deployments/testnet.json";
import { contractError, contractErrorCode } from "./format";

type Deployment = typeof rawDeployment & {
  seeded?: { open: string; settled: string; unfunded?: string };
};

export const deployment: Deployment = rawDeployment;
export const rpcUrl = import.meta.env.PUBLIC_RPC_URL || deployment.rpcUrl;
export const jitneyId = import.meta.env.PUBLIC_JITNEY_CONTRACT_ID || deployment.jitney.id;
export const tokenId = import.meta.env.PUBLIC_TOKEN_CONTRACT_ID || deployment.token.id;
export const passphrase = Networks.TESTNET;
export const explorer = "https://stellar.expert/explorer/testnet";
export const server = new rpc.Server(rpcUrl, { timeout: 20_000 });
const clientOptions = { rpcUrl, networkPassphrase: passphrase };
const jitney = new JitneyClient({ ...clientOptions, contractId: jitneyId });
const jnyToken = new TokenClient({ ...clientOptions, contractId: tokenId });

export type Signer = {
  address: string;
  sign: (tx: Transaction) => Promise<Transaction>;
};
export type TransactionProgress = { phase: "signing" | "submitted" | "confirmed"; ledger?: number };
export type TransactionNotice = (hash: string | null, label: string, progress?: TransactionProgress) => void;

let checkedNetwork: Promise<void> | undefined;
export function checkNetwork(): Promise<void> {
  checkedNetwork ??= server.getNetwork().then((network) => {
    const configured = import.meta.env.PUBLIC_NETWORK_PASSPHRASE || deployment.networkPassphrase;
    if (configured !== passphrase || network.passphrase !== passphrase) {
      throw new Error("Jitney requires a Stellar Testnet RPC endpoint.");
    }
  }).catch((error: unknown) => {
    checkedNetwork = undefined;
    throw error;
  });
  return checkedNetwork;
}

export async function ledgerNow() {
  await checkNetwork();
  const health: rpc.Api.GetHealthResponse & { latestLedgerCloseTime?: string } = await server.getHealth();
  if (health.latestLedgerCloseTime) {
    return { number: health.latestLedger, timestamp: Number(health.latestLedgerCloseTime) };
  }
  const ledger = await server.getLatestLedger();
  return { number: ledger.sequence, timestamp: Number(ledger.closeTime) };
}

export async function getTrip(trip_id: bigint) {
  await checkNetwork();
  const [tripTx, pledgeTx, previewTx, ledger] = await Promise.all([
    jitney.get_trip({ trip_id }),
    jitney.get_pledges({ trip_id }),
    jitney.preview({ trip_id }),
    ledgerNow(),
  ]);
  return {
    trip: tripTx.result.unwrap(),
    pledges: pledgeTx.result.unwrap(),
    preview: previewTx.result.unwrap(),
    ledger,
    fetchedAt: Date.now(),
  };
}

export type TripSnapshot = Awaited<ReturnType<typeof getTrip>>;

export async function getPledgePage(id: bigint, start: number) {
  return (await jitney.get_pledge_page({ trip_id: id, start_order: start })).result.unwrap();
}

export async function getTokenBalance(address: string): Promise<bigint> {
  await checkNetwork();
  return (await jnyToken.balance({ id: address })).result;
}

export class TransactionError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
  }
}

async function submit(
  signer: Signer, id: string, method: string, args: object, label: string, onNotice?: TransactionNotice,
  retries = 2,
): Promise<xdr.ScVal | undefined> {
  await checkNetwork();
  onNotice?.(null, label);
  const spec = id === jitneyId ? jitney.spec : jnyToken.spec;
  const account = await server.getAccount(signer.address);
  const operation = new Contract(id).call(method, ...spec.funcArgsToScVals(method, args));
  const unsigned = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(operation).setTimeout(90).build();
  const simulation = await server.simulateTransaction(unsigned);
  if (rpc.Api.isSimulationError(simulation)) {
    throw new TransactionError(simulation.error, contractErrorCode(simulation.error));
  }
  const resourceFee = simulation.transactionData.build().resourceFee;
  simulation.transactionData.setResourceFee(resourceFee + 50_000n);
  const prepared = rpc.assembleTransaction(unsigned, simulation).build();
  onNotice?.(null, label, { phase: "signing" });
  const signed = await signer.sign(prepared);
  const sent = await server.sendTransaction(signed);
  if (sent.status !== "PENDING" && sent.status !== "DUPLICATE") {
    throw new Error(`Testnet did not accept the transaction (${sent.status}).`);
  }
  onNotice?.(sent.hash, label, { phase: "submitted" });
  const result = await server.pollTransaction(sent.hash, { attempts: 32, sleepStrategy: () => 1_500 });
  if (result.status === rpc.Api.GetTransactionStatus.FAILED) {
    const diagnostics = result.diagnosticEventsXdr ?? [];
    // A different creation can advance NextTripId after simulation, so the
    // newly selected trip data key will be outside the prepared footprint.
    if (method === "create_trip" && retries > 0 && diagnostics.some(({ event }) => {
      const data: unknown = scValToNative(event.body.v0.data);
      return Array.isArray(data) && data[0] === "trying to access contract data key outside of the footprint";
    })) {
      return submit(signer, id, method, args, label, onNotice, retries - 1);
    }
    for (const { event } of diagnostics) {
      const [kind, detail] = event.body.v0.topics;
      if (kind?.type === "scvSymbol" && scValToNative(kind) === "error"
        && detail?.type === "scvError" && detail.error.type === "sceContract") {
        throw new TransactionError("Testnet rejected the contract call.", detail.error.contractCode);
      }
    }
  }
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(result.status === rpc.Api.GetTransactionStatus.NOT_FOUND
      ? "Testnet has not confirmed the transaction yet. Check its receipt before retrying."
      : "Testnet rejected the transaction. Check its receipt for details.");
  }
  onNotice?.(sent.hash, label, { phase: "confirmed", ledger: result.ledger });
  return result.returnValue;
}

type Mutation = "create_trip" | "join" | "close" | "withdraw" | "claim";
export async function writeTrip<K extends Mutation>(
  signer: Signer, method: K, args: Parameters<JitneyClient[K]>[0], label: string, onNotice?: TransactionNotice,
) {
  const value = await submit(signer, jitneyId, method, args, label, onNotice);
  return value ? scValToNative(value) : undefined;
}

export async function fundToken(signer: Signer, onNotice?: TransactionNotice) {
  try {
    await submit(signer, tokenId, "faucet", { to: signer.address }, "Funding demo JNY", onNotice);
  } catch (error) {
    // This address may already have used the faucet, even if its balance is zero.
    if (!(error instanceof TransactionError && error.code === 1)) throw error;
  }
}

export function displayError(error: unknown, lock?: number): string {
  const code = error instanceof TransactionError ? error.code : contractErrorCode(error);
  if (code) return contractError(code, lock);
  if (error instanceof Error && error.message.length < 200) return error.message;
  return "Testnet could not complete the request. Try again.";
}

export type TripEvent = {
  id: string;
  name: string;
  data: Record<string, unknown>;
  hash: string;
  ledger: number;
  closedAt: string;
};

export async function tripEvents(id: bigint): Promise<TripEvent[]> {
  await checkNetwork();
  const health = await server.getHealth();
  const knownDeployment = jitneyId === deployment.jitney.id ? deployment.jitney.ledger : 0;
  const filters: rpc.Api.EventFilter[] = [{
    type: "contract", contractIds: [jitneyId],
    topics: [[
      nativeToScVal("jitney", { type: "symbol" }).toXdr("base64"), "*",
      nativeToScVal(id, { type: "u64" }).toXdr("base64"),
    ]],
  }];
  const limit = 100;
  const events: TripEvent[] = [];
  let page = await server.getEvents({
    filters, startLedger: Math.max(knownDeployment, health.oldestLedger), limit,
  });
  while (true) {
    events.push(...page.events.map((event) => ({
      id: event.id,
      name: String(scValToNative(event.topic[1])),
      data: scValToNative(event.value) as Record<string, unknown>,
      hash: event.txHash,
      ledger: event.ledger,
      closedAt: event.ledgerClosedAt,
    })));
    if (page.events.length < limit) return events;
    page = await server.getEvents({ filters, cursor: page.cursor, limit });
  }
}
