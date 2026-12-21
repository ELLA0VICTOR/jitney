import type { CSSProperties } from "react";
import { amount } from "./components";

export type SeatAssignment = { charge: bigint; name: string; you: boolean };

export function SeatBoxes({ count, filled = [], numbered = false }: {
  count: number; filled?: SeatAssignment[]; numbered?: boolean;
}) {
  return <div className="seats" style={{ "--n": count } as CSSProperties} aria-label={`${filled.length} of ${count} seats filled`}>
    {Array.from({ length: count }, (_, index) => {
      const rider = filled[index];
      return <div className={`seat${rider ? " on" : ""}${rider?.you ? " me" : ""}`} key={index}>
        {rider ? <>{amount(rider.charge)}<small>{rider.you ? "You" : rider.name}</small></> : <>Empty{numbered && <small>Seat {index + 1}</small>}</>}
      </div>;
    })}
  </div>;
}
