import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { preview } from "@jitney/core";
import { Icon } from "./icon";
import { jny, short } from "./format";
import { explorer } from "./network";
import { useInView } from "./motion";

type ButtonStyle = { tone?: "y" | "g" | "k"; small?: boolean; wide?: boolean };
type ButtonProps = ButtonStyle & (ButtonHTMLAttributes<HTMLButtonElement> | LinkProps);

export function Button({ tone = "y", small, wide, className = "", ...props }: ButtonProps) {
  const classes = `btn btn-${tone}${small ? " btn-sm" : ""}${wide ? " btn-w" : ""} ${className}`;
  return "to" in props ? <Link className={classes} {...props} /> : <button type="button" className={classes} {...props} />;
}

export function Identicon({ seed }: { seed: string }) {
  let hash = 2166136261;
  for (const character of seed) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return <span className="idn" aria-hidden="true">
    {Array.from({ length: 25 }, (_, index) => {
      const column = index % 5;
      const bit = Math.floor(index / 5) * 3 + Math.min(column, 4 - column);
      return <i key={index} className={((hash >>> bit) & 1) ? "f" : undefined} />;
    })}
  </span>;
}

const digits = Array.from({ length: 10 }, (_, digit) => <span key={digit}>{digit}</span>);

export function Odometer({ value }: { value: string | number | null }) {
  const label = value === null ? "–" : String(value);
  return <span className="odo" aria-label={value === null ? "Pending" : label}>
    {[...label].map((character, index) => /\d/.test(character)
      ? <span key={index} aria-hidden="true" className="dg">
        <span className="col" style={{ transform: `translateY(${-Number(character) * 10}%)` }}>{digits}</span>
      </span>
      : <span key={index} aria-hidden="true" className="ch">{character}</span>)}
  </span>;
}

export function amount(value: bigint) {
  return jny(value).slice(0, -4);
}

export function hintText(quote: bigint, caps: readonly bigint[], capacity: number) {
  const result = preview(quote, caps, capacity);
  if (result.full) return "The waitlist is full. Pledges reopen if someone withdraws.";
  if (result.seatedIfClosedNow === capacity) return `All ${capacity} seats are filled. Anyone else who joins waits, and gets their full pledge back if no seat opens.`;
  if (result.unlockCap === null) return "No single pledge can add a seat right now.";
  return <>One more rider who can pay up to <b>{jny(result.unlockCap)}</b> seats {result.unlockSeated} and drops everyone's price to {amount(result.unlockCap)}.</>;
}

export function Hint({ children, className = "hint" }: { children: ReactNode; className?: string }) {
  return <div className={className}><Icon name="spark" /><span>{children}</span></div>;
}

export type TxStep = {
  label: string;
  phase: "ready" | "signing" | "submitted" | "confirmed";
  hash?: string;
  ledger?: number;
};

export function TxSteps({ steps, busy = false, error }: { steps: readonly TxStep[]; busy?: boolean; error?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  if (!steps.length && !error) return null;
  return <div className={`tx on${visible ? "" : " still"}`} ref={ref} aria-live="polite">
    {steps.map((step, index) => <div className={`tx-s ${step.phase === "confirmed" ? "ok" : busy && step.phase !== "ready" ? "run" : ""}`} key={index}>
      <span className="dot"><Icon name="check" /></span>
      <span>{step.label}{step.phase === "signing" && " · Signing"}{step.phase === "submitted" && " · Submitted"}{step.phase === "confirmed" && " · Confirmed"}</span>
      {step.hash && <a href={`${explorer}/tx/${step.hash}`} target="_blank" rel="noreferrer" title={step.hash}>
        <code>{short(step.hash, 6, 4)}</code>
      </a>}
      {step.ledger !== undefined && <code>#{step.ledger.toLocaleString("en-US")}</code>}
    </div>)}
    {error && <div className="err" role="alert"><Icon name="x" />{error}</div>}
  </div>;
}

export function Toast({ children }: { children: ReactNode }) {
  return <div className={`toast${children ? " on" : ""}`} role="status">{children}</div>;
}

export function useCopy() {
  const [feedback, setFeedback] = useState("");
  const timeout = useRef<number>(0);
  useEffect(() => () => clearTimeout(timeout.current), []);
  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback(label);
    } catch {
      setFeedback("Couldn't copy to the clipboard.");
    }
    clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setFeedback(""), 2_100);
  };
  return { feedback, copy };
}
