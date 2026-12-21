import { expect, test } from "vitest";
import { contractError, contractErrorCode, countdown, jny, parseJny } from "./format";

test("formats JNY at seven decimal places without rounding", () => {
  expect(jny(120_000_000n)).toBe("12 JNY");
  expect(jny(120_000_001n)).toBe("12.0000001 JNY");
  expect(jny(0n)).toBe("0 JNY");
  expect(parseJny(" 20.05 ")).toBe(200_500_000n);
  expect(parseJny("0.00000001")).toBeNull();
  expect(parseJny("0")).toBeNull();
  expect(parseJny("1e2")).toBeNull();
});

test("counts down past the deadline without going negative", () => {
  expect(countdown(61)).toBe("01:01");
  expect(countdown(3_662)).toBe("1:01:02");
  expect(countdown(86_400 * 7 + 3_600)).toBe("7d 1h");
  expect(countdown(-12)).toBe("00:00");
});

test("maps the on-chain contract codes to plain language", () => {
  expect(contractErrorCode(new Error("HostError: Error(Contract, #15)"))).toBe(15);
  expect(contractError(15)).toBe("This refund was already claimed.");
  for (let code = 1; code <= 16; code++) {
    expect(contractError(code)).not.toBe("The contract rejected the transaction.");
  }
});
