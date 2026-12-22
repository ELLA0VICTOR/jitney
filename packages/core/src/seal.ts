import { bls12_381 } from "@noble/curves/bls12-381.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { concatBytes, randomBytes } from "@noble/hashes/utils.js";
import { Address } from "@stellar/stellar-sdk";

const { Point } = bls12_381.G1;
const { Fr } = bls12_381.fields;

/** A pick only the creator can read while the question is open. */
export interface Seal {
  /** `r * G`, 96 bytes uncompressed. */
  point: Uint8Array;
  /** The answer number and 28 zero bytes, hidden by the pad. */
  hidden: Uint8Array;
}

export interface SealTarget {
  /** The round's public key, 96 bytes uncompressed. */
  roundKey: Uint8Array;
  market: string;
  buyer: string;
}

/** Turns 48 or more random bytes into a private key between 1 and the group order. */
export function toScalar(bytes: Uint8Array): bigint {
  if (bytes.length < 48) throw new RangeError("A private key needs at least 48 random bytes");
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  return (value % (Fr.ORDER - 1n)) + 1n;
}

export function publicKey(secret: bigint): Uint8Array {
  return Point.BASE.multiply(secret).toBytes(false);
}

export function secretToBytes(secret: bigint): Uint8Array {
  return Fr.toBytes(secret);
}

/** Reads a key back, such as the one a pick makes public. */
export function secretFromBytes(bytes: Uint8Array): bigint {
  return Fr.fromBytes(bytes);
}

export function seal(target: SealTarget, answer: number): Seal {
  const secret = toScalar(randomBytes(48));
  const shared = Point.fromBytes(target.roundKey).multiply(secret);
  const plain = new Uint8Array(32);
  new DataView(plain.buffer).setUint32(0, answer);
  return {
    point: publicKey(secret),
    hidden: xor(plain, pad(shared.toBytes(false), target)),
  };
}

/** What the creator's device does to read a ticket. Returns null when it holds no answer. */
export function unseal(sealed: Seal, secret: bigint, target: Omit<SealTarget, "roundKey">): number | null {
  const shared = Point.fromBytes(sealed.point).multiply(secret);
  const plain = xor(sealed.hidden, pad(shared.toBytes(false), target));
  if (plain.subarray(4).some((byte) => byte !== 0)) return null;
  return new DataView(plain.buffer).getUint32(0);
}

/** The market and the buyer are in the pad, so a copied ticket is worthless to the copier. */
function pad(shared: Uint8Array, target: Omit<SealTarget, "roundKey">): Uint8Array {
  return sha256(concatBytes(shared, addressBytes(target.market), addressBytes(target.buyer)));
}

function addressBytes(address: string): Uint8Array {
  return Uint8Array.from(new Address(address).toScVal().toXdr());
}

function xor(left: Uint8Array, right: Uint8Array): Uint8Array {
  return left.map((byte, index) => byte ^ (right[index] ?? 0));
}
