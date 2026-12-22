/** The flat drawings of the sample question. They belong to the landing page only. */
import { memo } from "react";

const y = "#F5C400", k = "#15130A", p = "#F1ECDF", g = "#4A463D", d = "#1F1D18", m = "#B7B2A4";

const ART = {
  cart: [y, `<path d="M7 19C9 10 39 10 41 19z" fill="${k}"/><path d="M24 12V8M24 19v10" stroke="${k}" stroke-width="2.500"/><rect x="11" y="27" width="26" height="11" rx="2" fill="${p}"/><path d="M11 31.500h26" stroke="${k}" stroke-width="2"/><circle cx="17" cy="40" r="4" fill="${k}"/><circle cx="31" cy="40" r="4" fill="${k}"/>`],
  ferry: [d, `<path d="M6 29h36l-5 9H12z" fill="${y}"/><rect x="14" y="19" width="19" height="10" fill="${p}"/><path d="M18 24h3M24 24h3" stroke="${k}" stroke-width="3"/><path d="M27 19v-7h5v7" fill="${p}"/><path d="M4 42c4-3 7 0 10 0s6-3 10 0 7 0 10 0 6-3 10 0" stroke="${m}" stroke-width="2" fill="none"/>`],
  night: [k, `<path d="M0 0h48v48H0z" fill="${d}"/><path d="M5 23 9 14h30l4 9z" fill="${y}"/><path d="M14.500 14 13 23M24 14v9M33.500 14 35 23" stroke="${k}" stroke-width="2"/><path d="M8 23v17M40 23v17M6 33h36" stroke="${p}" stroke-width="2.500"/><circle cx="37" cy="7" r="3.500" fill="${p}"/>`],
  gate: [p, `<path d="M8 41V20a16 14 0 0 1 32 0v21h-7V24a9 9 0 0 0-18 0v17z" fill="${k}"/><circle cx="24" cy="30" r="4" fill="${y}"/><path d="M4 41h40" stroke="${k}" stroke-width="2"/>`],
  bus: [y, `<rect x="5" y="13" width="38" height="22" rx="4" fill="${k}"/><path d="M10 18h7v7h-7zM20 18h7v7h-7zM30 18h8v7h-8z" fill="${p}"/><circle cx="14" cy="36" r="4" fill="${k}" stroke="${y}" stroke-width="2"/><circle cx="34" cy="36" r="4" fill="${k}" stroke="${y}" stroke-width="2"/>`],
  steps: [d, `<path d="M6 41v-7h9v-7h9v-7h9v-7h9v28z" fill="${p}"/><circle cx="14" cy="17" r="5" fill="${y}"/>`],
  roof: [p, `<path d="M9 42V22h30v20z" fill="${k}"/><path d="M14 27h5v5h-5zM22 27h5v5h-5zM30 27h5v5h-5zM14 35h5v7h-5zM30 35h5v7h-5z" fill="${y}"/><path d="M16 22v-7h8v7" fill="${g}"/><path d="M30 22V9" stroke="${k}" stroke-width="2"/>`],
  cinema: [p, `<path d="M7 15 38 7l2 7L9 22z" fill="${k}"/><rect x="8" y="21" width="32" height="20" rx="2" fill="${k}"/><path d="m21 26 8 5-8 5z" fill="${y}"/><path d="m15 13 3 6M24 10.500l3 6" stroke="${p}" stroke-width="2.500"/>`],
  pool: [y, `<path d="M0 28c6-4 10 0 16 0s10-4 16 0 10 0 16 0v20H0z" fill="${k}"/><circle cx="30" cy="15" r="5.500" fill="${k}"/><path d="M9 24 26 21" stroke="${k}" stroke-width="4.500" stroke-linecap="round"/><path d="M6 38c5-3 8 0 12 0s8-3 12 0 8 0 12 0" stroke="${y}" stroke-width="2" fill="none"/>`],
} satisfies Record<string, [string, string]>;

export type Drawing = keyof typeof ART;

export const Tile = memo(function Tile({ art, order }: { art: Drawing; order?: number }) {
  const [ground, inside] = ART[art];
  const style = order === undefined ? undefined : { "--i": order } as React.CSSProperties;
  return (
    <svg className="tile" viewBox="0 0 48 48" aria-hidden="true" style={style}
      dangerouslySetInnerHTML={{ __html: `<rect width="48" height="48" fill="${ground}"/>${inside}` }} />
  );
});
