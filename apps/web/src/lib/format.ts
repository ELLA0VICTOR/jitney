/** Amounts, dates and addresses the way people read them. */
export const UNIT = 10_000_000n;
const CENT = UNIT / 100n;

/** `$12`, `$12.50`, `$1,200`. */
export function money(amount: bigint): string {
  const cents = (amount + CENT / 2n) / CENT;
  const whole = (cents / 100n).toLocaleString("en-US");
  const rest = cents % 100n;
  return rest === 0n ? `$${whole}` : `$${whole}.${rest.toString().padStart(2, "0")}`;
}

/** `12.50`, for columns of figures. */
export function figure(amount: bigint): string {
  const cents = (amount + CENT / 2n) / CENT;
  return `${(cents / 100n).toLocaleString("en-US")}.${(cents % 100n).toString().padStart(2, "0")}`;
}

/** Turns typed dollars into the token's smallest unit. `undefined` if it isn't an amount. */
export function toUnits(text: string): bigint | undefined {
  const match = /^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(text.trim());
  if (!match) return undefined;
  return BigInt(match[1] ?? 0) * UNIT + BigInt((match[2] ?? "").padEnd(2, "0")) * CENT;
}

export const xlm = (stroops: bigint) =>
  (Number(stroops) / 1e7).toLocaleString("en-US", { maximumFractionDigits: stroops < UNIT ? 3 : 0 });

export const plural = (count: number, word: string) => `${count.toLocaleString("en-US")} ${word}${count === 1 ? "" : "s"}`;
export const short = (address: string) => `${address.slice(0, 4)}...${address.slice(-4)}`;

/** `45 s`, `12m`, `9h`, `6d`. */
export function left(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.ceil(seconds))}s`;
  if (seconds < 3_600) return `${Math.floor(seconds / 60)}m`;
  return seconds < 86_400 ? `${Math.floor(seconds / 3_600)}h` : `${Math.floor(seconds / 86_400)}d`;
}

export function longLeft(seconds: number): string {
  if (seconds < 60) return left(seconds);
  if (seconds < 3_600) return `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;
  return seconds < 86_400
    ? `${Math.floor(seconds / 3_600)}h ${Math.floor((seconds % 3_600) / 60)}m`
    : `${Math.floor(seconds / 86_400)}d ${Math.floor((seconds % 86_400) / 3_600)}h`;
}

/** `22 Dec, 14:05` in the reader's own time. */
export function when(seconds: number | bigint): string {
  const date = new Date(Number(seconds) * 1_000);
  return `${date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${
    date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

export function ago(seconds: number): string {
  if (seconds < 60) return "just now";
  if (seconds < 3_600) return `${Math.floor(seconds / 60)} min ago`;
  return seconds < 86_400 ? `${Math.round(seconds / 3_600)} h ago` : `${Math.round(seconds / 86_400)} d ago`;
}
