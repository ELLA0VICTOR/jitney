export type Selection = {
  seated: number[];
  charges: bigint[];
  baseShare: bigint;
  remainder: number;
};

export type Preview = {
  activePledges: number;
  seatedIfClosedNow: number;
  maxShareIfClosedNow: bigint;
  unlockCap: bigint | null;
  unlockSeated: number;
  full: boolean;
};

export function ceilShare(quote: bigint, seats: number): bigint {
  const divisor = BigInt(seats);
  return quote / divisor + (quote % divisor === 0n ? 0n : 1n);
}

export function select(quote: bigint, caps: readonly bigint[], capacity: number): Selection {
  const charges = caps.map(() => 0n);
  for (let seats = Math.min(capacity, caps.length); seats > 0; seats--) {
    const limit = ceilShare(quote, seats);
    const seated = caps.flatMap((cap, index) => cap >= limit ? [index] : []).slice(0, seats);
    if (seated.length !== seats) continue;
    const baseShare = quote / BigInt(seats);
    const remainder = Number(quote % BigInt(seats));
    seated.forEach((index, rank) => {
      charges[index] = baseShare + (rank < remainder ? 1n : 0n);
    });
    return { seated, charges, baseShare, remainder };
  }
  return { seated: [], charges, baseShare: 0n, remainder: 0 };
}

export function preview(quote: bigint, caps: readonly bigint[], capacity: number): Preview {
  const seated = select(quote, caps, capacity).seated.length;
  const result: Preview = {
    activePledges: caps.length,
    seatedIfClosedNow: seated,
    maxShareIfClosedNow: seated ? ceilShare(quote, seated) : 0n,
    full: caps.length === capacity * 2,
    unlockCap: null,
    unlockSeated: 0,
  };
  if (result.full) return result;
  for (let seats = capacity; seats > seated; seats--) {
    const need = ceilShare(quote, seats);
    if (caps.filter((cap) => cap >= need).length + 1 >= seats) {
      result.unlockCap = need;
      result.unlockSeated = seats;
      break;
    }
  }
  return result;
}
