import { describe, expect, it } from "vitest";
import { settlement } from "../src/money.ts";
import { mostEarned } from "../src/rounds.ts";
import type { Market } from "../src/ledger.ts";
import vectors from "./vectors.json" with { type: "json" };

describe("the money rule", () => {
  it("matches the contract to the last unit on every shared test value", () => {
    expect(vectors.length).toBeGreaterThan(400);
    for (const { ticket, prize, extra, returned, destroyed, won, ...rest } of vectors) {
      const sums = settlement({ ...rest, ticket: BigInt(ticket), prize: BigInt(prize), won: won as [number, number, number] });
      expect({
        extra: sums.extra.map(String), returned: String(sums.returned), destroyed: String(sums.destroyed),
      }).toEqual({ extra, returned, destroyed });
    }
  });

  it("gives the first test value in RULES.md", () => {
    const sums = settlement({ ticket: 500n, prize: 25_500n, base: 6, picked: 1, tickets: 28, favourite: 10, won: [10, 0, 0] });
    expect([sums.extras, sums.halves, sums.returned, sums.destroyed]).toEqual([9_500n - 0n, 4_500n, 11_500n, 9_000n]);
  });

  it("never pays a right ticket more than the app says it can earn", () => {
    let reached = 0;
    for (const { ticket, prize, base, tickets, extra, won } of vectors) {
      const most = mostEarned({ round: { ticket: BigInt(ticket), prize: BigInt(prize) }, state: { base, tickets } } as Market);
      // A period without winners pays nobody.
      const best = extra.map((amount, period) => (won[period] ? BigInt(amount) : 0n)).reduce((left, right) => (left > right ? left : right));
      expect(best).toBeLessThanOrEqual(most);
      if (best === most && best > 0n) reached += 1;
    }
    expect(reached).toBeGreaterThan(0);
  });

  it("asks the creator for the same 3,280 for each of the eight picks", () => {
    const votes = [3, 4, 1, 5, 2, 9, 2, 0];
    const tickets = votes.reduce((sum, count) => sum + count, 0);
    for (const count of votes) {
      const sums = settlement({
        ticket: 100n, prize: 6_000n, base: 8, picked: 1, tickets, favourite: 9, won: [count, 0, 0],
      });
      expect(6_000n - sums.returned).toBe(3_280n);
    }
  });
});
