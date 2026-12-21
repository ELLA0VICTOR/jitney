import { expect, test } from "vitest";
import { preview, select } from "../src";
import vectors from "./vectors.json";

test.each(vectors)("matches Rust for quote $quote, seats $capacity, caps $caps", (vector) => {
  const quote = BigInt(vector.quote);
  const caps = vector.caps.map(BigInt);
  expect(select(quote, caps, vector.capacity)).toEqual({
    seated: vector.seated,
    charges: vector.charges.map(BigInt),
    baseShare: BigInt(vector.baseShare),
    remainder: vector.remainder,
  });
  expect(preview(quote, caps, vector.capacity)).toEqual({
    activePledges: caps.length,
    seatedIfClosedNow: vector.seated.length,
    maxShareIfClosedNow: BigInt(vector.maxShare),
    unlockCap: vector.unlockCap === null ? null : BigInt(vector.unlockCap),
    unlockSeated: vector.unlockSeated,
    full: vector.full,
  });
});
