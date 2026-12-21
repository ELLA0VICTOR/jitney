const SCALE = 10_000_000n;
const MAX_AMOUNT = (1n << 127n) - 1n;

export function jny(value: bigint): string {
  const whole = value / SCALE;
  const fraction = (value % SCALE).toString().padStart(7, "0").replace(/0+$/, "");
  return `${whole}${fraction ? `.${fraction}` : ""} JNY`;
}

export function parseJny(input: string): bigint | null {
  const normalized = input.trim();
  if (!/^\d{1,32}(\.\d{1,7})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const amount = BigInt(whole) * SCALE + BigInt(fraction.padEnd(7, "0"));
  return amount > 0n && amount <= MAX_AMOUNT ? amount : null;
}

export function countdown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor(total / 3_600) % 24;
  const minutes = Math.floor(total / 60) % 60;
  const clock = `${String(minutes).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  if (days) return `${days}d ${hours}h`;
  return hours ? `${hours}:${clock}` : clock;
}

export function clockTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(timestamp * 1_000);
}

export function short(value: string, prefix = 7, suffix = 4): string {
  return `${value.slice(0, prefix)}…${value.slice(-suffix)}`;
}

export function contractErrorCode(error: unknown): number | undefined {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const match = /(?:Contract,\s*#|contract error:\s*#)(\d+)\b/i.exec(message);
  return match ? Number(match[1]) : undefined;
}

export function contractError(code: number, lock?: number): string {
  const messages: Record<number, string> = {
    1: "This trip could not be found.",
    2: "This trip is already closed.",
    3: "Close the trip before claiming a refund.",
    4: "The deadline has not passed on Testnet yet.",
    5: lock ? `Joining closed at ${clockTime(lock)}.` : "The join window has ended.",
    6: "You already pledged on this trip.",
    7: "The waitlist is full.",
    8: "Enter a cap above zero and no larger than the quote.",
    9: "Check the quote and the operator address.",
    10: "Choose between two and eight seats.",
    11: "Choose a lock time before the deadline, within 30 days.",
    12: "Use a title of at most 48 bytes.",
    13: "This rider has no pledge on this trip.",
    14: "Nothing to claim. Your whole pledge paid for your seat.",
    15: "This refund was already claimed.",
    16: "This operation exceeded a contract limit.",
  };
  return messages[code] ?? "The contract rejected the transaction.";
}
