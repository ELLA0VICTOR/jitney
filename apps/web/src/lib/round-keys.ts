/** Round keys live in memory only. They come back from the creator's signature whenever they are needed. */
import { publicKey, roundKeyFromSignature, roundKeyMessage, unseal, type Market, type Ticket } from "@market/core";
import { DESK, PASSPHRASE } from "./config.ts";

export type SignMessage = (message: string) => Promise<Uint8Array>;
const keys = new Map<string, bigint>();
const same = (left: Uint8Array, right: Uint8Array) => left.length === right.length && left.every((byte, at) => byte === right[at]);

const deriveKey = async (nonce: Uint8Array, sign: SignMessage) =>
  roundKeyFromSignature(await sign(roundKeyMessage({ networkPassphrase: PASSPHRASE, factory: DESK, nonce })));

/** Signs twice and compares. An account that signs differently each time would lose the key, and with it the prize. */
export async function newRoundKey(nonce: Uint8Array, sign: SignMessage, onFirst: () => void): Promise<bigint> {
  const first = await deriveKey(nonce, sign);
  onFirst();
  if (first !== await deriveKey(nonce, sign)) {
    throw new Error("This wallet signs the same message differently each time, so it could never get the key back. Without the key you can't pick, and you would lose the prize. Use a demo account or another wallet. Nothing was locked.");
  }
  return first;
}

export const knownKey = (market: string) => keys.get(market);
export const keepKey = (market: string, key: bigint) => { keys.set(market, key); };

export async function recoverKey({ id, round }: Pick<Market, "id" | "round">, sign: SignMessage): Promise<bigint> {
  const known = keys.get(id);
  if (known) return known;
  const key = await deriveKey(round.nonce, sign);
  if (!same(publicKey(key), round.key)) throw new Error("This signature doesn't open the tickets of this question. Use the account and the wallet that asked it.");
  keys.set(id, key);
  return key;
}

const read = new Map<string, number | null>();

/** What a ticket backs, as the creator reads it. Null when it says nothing the contract would count. */
export function readTicket(market: string, number: number, ticket: Ticket, key: bigint): number | null {
  if (!ticket.seal) return ticket.pick;
  const place = `${market}.${number}`;
  let pick = read.get(place);
  if (pick === undefined) {
    pick = unseal(ticket.seal, key, { market, buyer: ticket.who });
    if (pick !== null && pick >= ticket.answers) pick = null;
    read.set(place, pick);
  }
  return pick;
}
