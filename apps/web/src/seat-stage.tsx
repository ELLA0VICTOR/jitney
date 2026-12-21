import { select } from "@jitney/core";
import type { CSSProperties } from "react";
import { amount } from "./components";

export type StageRider = { cap: bigint; present: boolean; isMe?: boolean; id?: string | number };
type StageProps = {
  quote: bigint;
  capacity: number;
  riders: readonly StageRider[];
  settled?: boolean;
  offsetX?: number;
  instant?: boolean;
};

function position(x: number, y: number): CSSProperties {
  return { "--x": x, "--y": y } as CSSProperties;
}

export function SeatStage({ quote, capacity, riders, settled, offsetX = 0, instant }: StageProps) {
  const width = 1000;
  const height = 500;
  const seatWidth = 104;
  const seatHeight = 82;
  const gap = 16;
  const columns = Math.ceil(capacity / 2);
  const bodyWidth = 46 + columns * seatWidth + (columns - 1) * gap + 34 + 150;
  const bodyHeight = 262;
  const x0 = Math.round((width - bodyWidth) / 2);
  const y0 = 66;
  const front = x0 + bodyWidth;
  const seats = Array.from({ length: capacity }, (_, index) => {
    const column = Math.floor(index / 2);
    return {
      x: front - 150 - 34 - (column + 1) * seatWidth - column * gap,
      y: index % 2 ? y0 + bodyHeight - 26 - seatHeight : y0 + 26,
    };
  });
  const present = riders.flatMap((rider, index) => rider.present ? [index] : []);
  const selection = select(quote, present.map((index) => riders[index].cap), capacity);
  const occupied = new Map(selection.seated.map((index, seat) => [present[index], seats[seat]]));
  const waiting = present.filter((index) => !occupied.has(index));
  const step = Math.min(70, (bodyWidth - 60) / Math.max(1, waiting.length - 1));
  const vehicle = { transform: `translateX(${offsetX * .1}cqw)` };
  const label = `${occupied.size} of ${capacity} seats filled, ${waiting.length} waiting`;

  return <div className={`stage${instant ? " instant" : ""}`} role="img" aria-label={label}>
    <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <line className="lane" x1="-200" y1="30" x2="1200" y2="30" />
      <line className="curb" x1="-200" y1="362" x2="1200" y2="362" />
      <g className="veh" transform={`translate(${offsetX} 0)`} style={{ transform: `translateX(${offsetX}px)` }}>
        <rect className="van-body" x={x0} y={y0} width={bodyWidth} height={bodyHeight} rx="30" />
        <path className="van-glass" d={`M${front - 70} ${y0 + 22}q46 8 50 109q-4 109 -50 109`} />
        <line className="van-glass" x1={front - 140} y1={y0 + 14} x2={front - 140} y2={y0 + bodyHeight - 14} />
        <circle className="van-glass" cx={front - 104} cy={y0 + 64} r="20" />
        <line className="van-glass" x1={front - 124} y1={y0 + 64} x2={front - 84} y2={y0 + 64} />
      </g>
    </svg>
    <span className="stg-lbl veh" style={{ ...vehicle, left: `${(front - 128) / 10}%`, top: "32.8%" }}>Driver</span>
    <span className="stg-lbl" style={{ left: `${x0 / 10}%`, top: "74%" }}>Waiting</span>
    {seats.map(({ x, y }, index) => <div key={index} className={`seat veh${index < occupied.size ? " on" : ""}`}
      style={{ ...vehicle, width: "10.4%", height: "16.4%", left: `${x / 10}%`, top: `${y / 5}%` }}><i>{index + 1}</i></div>)}
    {riders.map((rider, index) => {
      const seat = occupied.get(index);
      const x = seat ? seat.x + seatWidth / 2 + 8 : rider.present ? x0 + 30 + waiting.indexOf(index) * step : -80;
      const y = seat ? seat.y + seatHeight / 2 : 418;
      const charge = selection.charges[present.indexOf(index)] ?? 0n;
      const refund = rider.cap - charge;
      return <div key={rider.id ?? index}>
        <span className={`tok ${rider.present ? seat ? "in" : "wait" : "off"}${rider.isMe ? " me" : ""}`}
          style={position(x + (seat ? offsetX : 0), y)}>{amount(settled && seat ? charge : rider.cap)}</span>
        <span className={`gain${settled && seat && refund > 0n ? " on" : ""}`}
          style={position(x + offsetX, y - 52)}>+{amount(refund)} back</span>
      </div>;
    })}
  </div>;
}
