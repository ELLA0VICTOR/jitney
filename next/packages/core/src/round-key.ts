import { sha512 } from "@noble/hashes/sha2.js";
import { bytesToHex, concatBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import { toScalar } from "./seal.ts";

export interface RoundKeyInput {
  networkPassphrase: string;
  factory: string;
  /** The public random number stored with the market. */
  nonce: Uint8Array;
}

/**
 * The message a creator signs to make a round's key, and to get it back on another device.
 * Never change the wording: an old round's key depends on every letter of it.
 */
export function roundKeyMessage(input: RoundKeyInput): string {
  return [
    "Sign to make or recover the key that opens the tickets of one question.",
    "Whoever has this signature can read those tickets. Only sign it on the site where you ask.",
    "",
    `Network: ${input.networkPassphrase}`,
    `Factory: ${input.factory}`,
    `Question: ${bytesToHex(input.nonce)}`,
  ].join("\n");
}

/** Keep the result in memory only. Never store it or log it. */
export function roundKeyFromSignature(signature: Uint8Array): bigint {
  if (signature.length !== 64) throw new RangeError("Expected a 64-byte signature");
  return toScalar(sha512(concatBytes(utf8ToBytes("round-key-v1"), signature)));
}
