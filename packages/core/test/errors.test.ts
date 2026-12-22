import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ContractError, knownErrorCodes, plainError } from "../src/errors.ts";

const codesIn = (path: string) => [...readFileSync(new URL(`../../../contracts/${path}`, import.meta.url), "utf8")
  .matchAll(/^\s+[A-Z]\w+ = (\d+),/gm)].map((match) => Number(match[1]));

describe("error sentences", () => {
  it("cover every error in every contract", () => {
    const codes = [...codesIn("market/src/errors.rs"), ...codesIn("desk/src/lib.rs"), ...codesIn("demo_token/src/lib.rs")];
    expect(codes.length).toBe(17);
    expect([...knownErrorCodes].sort()).toEqual(codes.sort());
  });

  it("read as plain sentences", () => {
    for (const code of knownErrorCodes) {
      const text = new ContractError(code).message;
      expect(text).toMatch(/^[A-Z].*\.$/);
      expect(text).not.toMatch(/—|sponsor/i);
    }
    expect(plainError(new Error("HostError: Error(Contract, #11)\n lots of detail"))).toContain("full for now");
    expect(plainError(new Error("HostError: { weird }"))).toBe("Testnet could not do this right now. Try again.");
  });
});
