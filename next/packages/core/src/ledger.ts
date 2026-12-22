/**
 * Reads markets straight from the ledger. The contracts have no view functions, and one request
 * brings back up to 200 entries, which is faster than asking for tickets one at a time.
 */
import { Address, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { rpc } from "@stellar/stellar-sdk";
import type { Seal } from "./seal.ts";

const MOST_KEYS = 200;

export interface Round {
  creator: string;
  token: string;
  key: Uint8Array;
  nonce: Uint8Array;
  ticket: bigint;
  prize: bigint;
  grant: bigint;
  openings: number;
  opened_at: bigint;
  closes: [bigint, bigint, bigint];
  decide_by: bigint;
}

export interface State {
  answers: number;
  base: number;
  tickets: number;
  picked: number[];
  revealed: Uint8Array | null;
  cancelled: boolean;
  opened: number;
  won: [number, number, number];
  favourite: number;
  paid: number;
  settled: boolean;
}

export interface Texts {
  question: string;
  about: string;
  creator_name: string;
  kind: string;
  photo: string;
}

export interface Answer {
  title: string;
  why: string;
  by: string;
  payee: string | null;
  agreed: boolean;
}

export interface Ticket {
  who: string;
  /** Null on the ticket that came with a new answer, which was never sealed. */
  seal: Seal | null;
  pick: number | null;
  period: 0 | 1 | 2;
  answers: number;
  bought_at: bigint;
  paid: boolean;
}

export interface Market {
  id: string;
  round: Round;
  state: State;
  texts: Texts;
  answers: Answer[];
  tickets: Ticket[];
  /** Opened tickets on each answer. */
  heat: number[];
}

type StoredTicket = Omit<Ticket, "seal"> & { cover: ["Open"] | ["Sealed", Seal] };

/** A contract's storage key, such as `storageKey("Ticket", 3)`. */
export function storageKey(name: string, ...parts: (number | string | Uint8Array)[]): xdr.ScVal {
  return xdr.ScVal.scvVec([nativeToScVal(name, { type: "symbol" }), ...parts.map((part) => {
    if (typeof part === "number") return nativeToScVal(part, { type: "u32" });
    if (typeof part === "string") return new Address(part).toScVal();
    return nativeToScVal(part, { type: "bytes" });
  })]);
}

function ledgerKey(contract: string, key: xdr.ScVal): xdr.LedgerKey {
  return xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
    contract: new Address(contract).toScAddress(), key, durability: xdr.ContractDataDurability.persistent,
  }));
}

/** Reads several stored values at once. A missing one is `undefined`. */
export async function readStored(server: rpc.Server, contract: string, keys: xdr.ScVal[]): Promise<unknown[]> {
  const found = new Map<string, unknown>();
  const batches = [];
  for (let start = 0; start < keys.length; start += MOST_KEYS) {
    batches.push(keys.slice(start, start + MOST_KEYS).map((key) => ledgerKey(contract, key)));
  }
  for (const { entries } of await Promise.all(batches.map((batch) => server.getLedgerEntries(...batch)))) {
    for (const { val } of entries) {
      if (val.type === "contractData") found.set(val.value.key.toXdr("base64"), scValToNative(val.value.val));
    }
  }
  return keys.map((key) => found.get(key.toXdr("base64")));
}

/** Reads what a contract keeps next to its code, by key name. `undefined` if there is no contract. */
export async function readInstance(server: rpc.Server, contract: string): Promise<Record<string, unknown> | undefined> {
  const { entries } = await server.getLedgerEntries(ledgerKey(contract, xdr.ScVal.scvLedgerKeyContractInstance()));
  const val = entries[0]?.val;
  if (val?.type !== "contractData" || val.value.val.type !== "scvContractInstance") return undefined;
  const stored = val.value.val.value.storage ?? [];
  return Object.fromEntries(stored.map((entry) => [(scValToNative(entry.key) as string[])[0], scValToNative(entry.val)]));
}

function toTicket({ cover, ...rest }: StoredTicket): Ticket {
  return { ...rest, seal: cover[0] === "Sealed" ? cover[1] : null };
}

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

/** Everything about one market. `undefined` if the address holds no market. */
export async function readMarket(server: rpc.Server, id: string): Promise<Market | undefined> {
  const instance = await readInstance(server, id);
  if (!instance?.Round || !instance.State) return undefined;
  const round = instance.Round as Round;
  const state = instance.State as State;
  const values = await readStored(server, id, [
    storageKey("Texts"),
    ...range(state.answers).map((number) => storageKey("Answer", number)),
    ...range(state.answers).map((number) => storageKey("Heat", number)),
    ...range(state.tickets).map((number) => storageKey("Ticket", number)),
  ]);
  const tickets = values.slice(1 + 2 * state.answers) as (StoredTicket | undefined)[];
  const answers = values.slice(1, 1 + state.answers) as (Answer | undefined)[];
  if (!values[0] || answers.includes(undefined) || tickets.includes(undefined)) {
    throw new Error("Part of this market could not be read from Testnet");
  }
  return {
    id, round, state,
    texts: values[0] as Texts,
    answers: answers as Answer[],
    heat: values.slice(1 + state.answers, 1 + 2 * state.answers).map((heat) => (heat as number | undefined) ?? 0),
    tickets: (tickets as StoredTicket[]).map(toTicket),
  };
}
