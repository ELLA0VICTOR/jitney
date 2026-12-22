/**
 * Reads markets straight from the ledger. The contracts have no view functions, and one request
 * brings back up to 200 entries, which is faster than asking for tickets one at a time.
 */
import { sha256 } from "@noble/hashes/sha2.js";
import { concatBytes } from "@noble/hashes/utils.js";
import { Address, StrKey, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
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

const plain = (key: xdr.LedgerKey) => key.toXdr("base64");

/** Reads any number of contract entries, 200 at a time. */
async function readEntries(server: rpc.Server, keys: xdr.LedgerKey[]): Promise<Map<string, xdr.ScVal>> {
  const batches = [];
  for (let start = 0; start < keys.length; start += MOST_KEYS) batches.push(keys.slice(start, start + MOST_KEYS));
  const answers = await Promise.all(batches.map((batch) => server.getLedgerEntries(...batch)));
  const found = new Map<string, xdr.ScVal>();
  for (const { entries } of answers) {
    for (const { key, val } of entries) if (val.type === "contractData") found.set(plain(key), val.value.val);
  }
  return found;
}

/** Reads several stored values of one contract. A missing one is `undefined`. */
export async function readStored(server: rpc.Server, contract: string, keys: xdr.ScVal[]): Promise<unknown[]> {
  const wanted = keys.map((key) => ledgerKey(contract, key));
  const found = await readEntries(server, wanted);
  return wanted.map((key) => {
    const value = found.get(plain(key));
    return value && scValToNative(value) as unknown;
  });
}

/** Reads what contracts keep next to their code, by key name. `undefined` where there is no contract. */
export async function readInstances(server: rpc.Server, contracts: string[]): Promise<(Record<string, unknown> | undefined)[]> {
  const wanted = contracts.map((contract) => ledgerKey(contract, xdr.ScVal.scvLedgerKeyContractInstance()));
  const found = await readEntries(server, wanted);
  return wanted.map((key) => {
    const value = found.get(plain(key));
    if (value?.type !== "scvContractInstance") return undefined;
    return Object.fromEntries((value.value.storage ?? []).map((entry) =>
      [String((scValToNative(entry.key) as string[])[0]), scValToNative(entry.val) as unknown]));
  });
}

function toTicket({ cover, ...rest }: StoredTicket): Ticket {
  return { ...rest, seal: cover[0] === "Sealed" ? cover[1] : null };
}

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

/**
 * Everything about these markets, in three rounds of requests however many there are. Addresses
 * that hold no readable market are left out, and so are the ones `keep` refuses.
 */
export async function readMarkets(
  server: rpc.Server, ids: string[], keep: (texts: Texts) => boolean = () => true,
): Promise<Market[]> {
  const instances = await readInstances(server, ids);
  const known = ids.flatMap((id, index) => {
    const instance = instances[index];
    return instance?.Round && instance.State ? [{ id, round: instance.Round as Round, state: instance.State as State }] : [];
  });
  const wanted = known.map(({ id }) => ledgerKey(id, storageKey("Texts")));
  const allTexts = await readEntries(server, wanted);
  const kept = known.flatMap((market, index) => {
    const value = allTexts.get(plain(wanted[index] as xdr.LedgerKey));
    const texts = value && scValToNative(value) as Texts;
    return texts && keep(texts) ? [{ ...market, texts }] : [];
  });
  const keys = kept.map(({ id, state }) => ({
    answers: range(state.answers).map((number) => ledgerKey(id, storageKey("Answer", number))),
    heat: range(state.answers).map((number) => ledgerKey(id, storageKey("Heat", number))),
    tickets: range(state.tickets).map((number) => ledgerKey(id, storageKey("Ticket", number))),
  }));
  const found = await readEntries(server, keys.flatMap(({ answers, heat, tickets }) => [...answers, ...heat, ...tickets]));
  const values = (list: xdr.LedgerKey[]) => list.map((key) => {
    const value = found.get(plain(key));
    return value && scValToNative(value) as unknown;
  });
  return kept.flatMap((market, index) => {
    const mine = keys[index];
    if (!mine) return [];
    const answers = values(mine.answers);
    const tickets = values(mine.tickets);
    if (answers.includes(undefined) || tickets.includes(undefined)) return [];
    return [{
      ...market,
      answers: answers as Answer[],
      heat: values(mine.heat).map((heat) => (heat as number | undefined) ?? 0),
      tickets: (tickets as StoredTicket[]).map(toTicket),
    }];
  });
}

/** One market, or `undefined` if the address holds none. */
export async function readMarket(server: rpc.Server, id: string): Promise<Market | undefined> {
  return (await readMarkets(server, [id]))[0];
}

/** The addresses of every market the factory made, newest first. */
export async function readMarketIds(server: rpc.Server, desk: string): Promise<string[]> {
  const [instance] = await readInstances(server, [desk]);
  if (typeof instance?.Total !== "number") throw new Error("The factory was not found on Testnet");
  const ids = await readStored(server, desk, range(instance.Total).map((number) => storageKey("Market", number)));
  return ids.filter((id): id is string => typeof id === "string").reverse();
}

/** The addresses of one creator's markets, newest first. */
export async function readRoundsOf(server: rpc.Server, desk: string, creator: string): Promise<string[]> {
  const [count] = await readStored(server, desk, [storageKey("Rounds", creator)]);
  if (typeof count !== "number") return [];
  const ids = await readStored(server, desk, range(count).map((number) => storageKey("Round", creator, number)));
  return ids.filter((id): id is string => typeof id === "string").reverse();
}

/** The address the factory gives a creator's market. Nobody else can put a contract there. */
export function marketAddress(passphrase: string, desk: string, creator: string, nonce: Uint8Array): string {
  const salt = sha256(concatBytes(new Address(creator).toScVal().toXdr(), nonce));
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(new xdr.HashIdPreimageContractId({
    networkId: sha256(new TextEncoder().encode(passphrase)),
    contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(new xdr.ContractIdPreimageFromAddress({
      address: new Address(desk).toScAddress(), salt,
    })),
  }));
  return StrKey.encodeContract(sha256(preimage.toXdr()));
}
