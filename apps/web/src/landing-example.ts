import type { CSSProperties } from "react";
import { preview, select } from "@jitney/core";
import { amount } from "./components";

export const unit = 10_000_000n;
export const exampleQuote = 60n * unit;
export const exampleSeats = 5;
export const exampleCaps = [20n, 20n, 20n, 12n, 12n].map((cap) => cap * unit);
export const exampleSelection = select(exampleQuote, exampleCaps, exampleSeats);
export const examplePreview = preview(exampleQuote, exampleCaps, exampleSeats);
export const exampleLocked = exampleCaps.reduce((total, cap) => total + cap, 0n);
export const examplePaid = exampleSelection.seated.length ? exampleQuote : 0n;
export const exampleBack = exampleLocked - examplePaid;

export function order(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

function precise(value: bigint) {
  return `${value / unit}.${(value % unit).toString().padStart(7, "0")}`;
}

export const receiptRows: [string, string, string?][] = [
  ["Operator quote", precise(exampleQuote)],
  ["Seated", `${exampleSelection.seated.length} of ${exampleSeats}`],
  ["Each seat", precise(examplePreview.maxShareIfClosedNow)],
  ...exampleCaps.map((cap, index): [string, string, string?] => {
    const refund = cap - exampleSelection.charges[index];
    return [`Rider ${index + 1}, max ${amount(cap)}`, refund ? `+${precise(refund)}` : "0", index === 0 ? "sep" : undefined];
  }),
  ["Locked", precise(exampleLocked), "sep tot"],
  ["Paid to operator", precise(examplePaid)],
  ["Returned", precise(exampleBack)],
  ["Left in contract", amount(exampleLocked - examplePaid - exampleBack), "tot"],
];
