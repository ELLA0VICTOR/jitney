import { randomBytes } from "node:crypto";
import { Address, Keypair, StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { NAME } from "../src/name.ts";
import { roundKeyFromSignature, roundKeyMessage } from "../src/round-key.ts";
import { publicKey, seal, secretFromBytes, secretToBytes, toScalar, unseal } from "../src/seal.ts";

const secret = toScalar(randomBytes(48));
const market = StrKey.encodeContract(randomBytes(32));
const buyer = Keypair.random().publicKey();
const target = { roundKey: publicKey(secret), market, buyer };

describe("a sealed ticket", () => {
  it("opens for the creator and nobody else", () => {
    for (const answer of [0, 1, 49, 65_536]) {
      const ticket = seal(target, answer);
      expect(unseal(ticket, secret, { market, buyer })).toBe(answer);
      expect(unseal(ticket, toScalar(randomBytes(48)), { market, buyer })).toBeNull();
    }
  });

  it("is worthless to someone who copies it, and in another market", () => {
    const ticket = seal(target, 3);
    expect(unseal(ticket, secret, { market, buyer: Keypair.random().publicKey() })).toBeNull();
    expect(unseal(ticket, secret, { market: StrKey.encodeContract(randomBytes(32)), buyer })).toBeNull();
  });

  it("opens for anyone once the pick has made the key public", () => {
    expect(secretFromBytes(secretToBytes(secret))).toBe(secret);
  });

  it("looks different every time, even for the same answer", () => {
    expect(Buffer.from(seal(target, 3).hidden)).not.toEqual(Buffer.from(seal(target, 3).hidden));
  });
});

describe("the round key", () => {
  const factory = new Address(market).toString();
  const message = (nonce: Uint8Array) => roundKeyMessage({ networkPassphrase: "Test", factory, nonce });
  const nonce = randomBytes(32);

  it("comes back the same from the same wallet, and only from it", () => {
    const wallet = Keypair.random();
    const key = roundKeyFromSignature(wallet.signMessage(message(nonce)));
    expect(roundKeyFromSignature(wallet.signMessage(message(nonce)))).toBe(key);
    expect(roundKeyFromSignature(Keypair.random().signMessage(message(nonce)))).not.toBe(key);
    expect(roundKeyFromSignature(wallet.signMessage(message(randomBytes(32))))).not.toBe(key);
  });

  it("doesn't depend on the product's name, which may still change", () => {
    expect(message(nonce).toLowerCase()).not.toContain(NAME.toLowerCase());
  });
});
