import { useCallback, useEffect, useRef, useState } from "react";
import { money } from "../lib/format.ts";
import { Icon } from "../ui/icons.tsx";
import { Tile } from "./art.tsx";
import { calm, useVisible } from "./motion.ts";
import { Odometer } from "./odometer.tsx";
import { favourite, hash, sample, tickets, total, votes } from "./sample.ts";

const PER_ROW = 7;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Where every envelope sits: in a loose pile for everyone else, in columns for the one who asked. */
function positions(width: number, height: number, reads: boolean, seen: number): { x: number; y: number }[] {
  const column = width / sample.answers.length;
  const w = column * 0.62;
  const h = height / 11;
  const stacked = sample.answers.map(() => 0);
  return tickets.map(({ answer }, index) => {
    let x: number;
    let y: number;
    if (reads) {
      const below = stacked[answer] ?? 0;
      stacked[answer] = below + 1;
      x = answer * column + (column - w) / 2;
      y = -h * 0.5 - below * h * 1.16;
    } else {
      const row = Math.floor(index / PER_ROW);
      const inRow = Math.min(PER_ROW, total - row * PER_ROW);
      const lean = hash(`p${index}`);
      x = width / 2 + ((index % PER_ROW) - (inRow - 1) / 2) * w * 1.3 - w / 2 + ((lean % 7) - 3) * 1.2;
      y = -height * 0.18 - row * h * 1.55 + ((lean % 5) - 2) * 1.5;
    }
    return { x, y: index < seen ? y : y - height * 0.5 };
  });
}

export function Views() {
  const board = useRef<HTMLDivElement>(null);
  const pit = useRef<HTMLDivElement>(null);
  const [reads, setReads] = useState(calm);
  const [seen, setSeen] = useState(() => (calm() ? total : 0));
  const [playing, setPlaying] = useState(() => !calm());
  const shown = useVisible(board, 0.3);

  const place = useCallback(() => {
    const box = pit.current;
    if (!box) return;
    const spots = positions(box.clientWidth, box.clientHeight, reads, seen);
    [...box.children].forEach((envelope, index) => {
      const spot = spots[index];
      if (!(envelope instanceof HTMLElement) || !spot) return;
      envelope.style.setProperty("--x", `${spot.x}px`);
      envelope.style.setProperty("--yy", `${spot.y}px`);
      envelope.classList.toggle("out", index >= seen);
    });
  }, [reads, seen]);
  useEffect(() => {
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [place]);

  // Until the visitor takes over: the envelopes arrive one by one, wait, then sort themselves.
  useEffect(() => {
    if (!playing || !shown) return;
    let stopped = false;
    void (async () => {
      while (!stopped) {
        setReads(false);
        setSeen(0);
        await wait(500);
        for (let count = 1; count <= total && !stopped; count += 1) { setSeen(count); await wait(70); }
        await wait(2_300);
        if (stopped) return;
        setReads(true);
        await wait(5_200);
      }
    })();
    return () => { stopped = true; };
  }, [playing, shown]);

  const choose = (mine: boolean) => { setPlaying(false); setSeen(total); setReads(mine); };

  return (
    <section className="views sec" id="views"><div className="wrap">
      <div className="v-top">
        <div>
          <h2 className="h2" data-r>Same tickets. Two views.</h2>
          <p className="sub" data-r style={{ "--i": 1 }}>A coffee company wants a spot for its second cart. Its rivals would love to read the replies. All they get is a pile of envelopes.</p>
        </div>
        <div className="sw" role="group" aria-label="Whose view" data-r style={{ "--i": 2 }}>
          <button aria-pressed={!reads} onClick={() => choose(false)}>Everyone else</button>
          <button aria-pressed={reads} onClick={() => choose(true)}>The one who asked</button>
        </div>
      </div>
      <BoardFrame boardRef={board} reads={reads}>
        <div className="b-h">
          <span><Tile art="cart" /></span>
          <div><h3>{sample.question}</h3><small>Asked by {sample.by}. Sample market.</small></div>
          <div className="fx">
            <div><small>Prize</small><b>{money(sample.prize)}</b></div>
            <div><small>Tickets</small><b><Odometer value={String(seen)} /></b></div>
          </div>
        </div>
        <div className="pit" ref={pit} aria-hidden="true">
          {tickets.map((_, index) => (
            <span className="env" key={index} style={{ "--i": index }}>
              <svg viewBox="0 0 60 26" preserveAspectRatio="none">
                <rect className="cl" x="1" y="1" width="58" height="24" rx="3" vectorEffect="non-scaling-stroke" />
                <path className="fl" d="M2 3l28 14L58 3" vectorEffect="non-scaling-stroke" />
                <path className="wr" d="M12 10h26M12 17h16" vectorEffect="non-scaling-stroke" />
              </svg>
            </span>
          ))}
        </div>
        <div className="cols">
          {sample.answers.map(({ name, art }, index) => (
            <div key={name} className={index === favourite ? "best" : ""}>
              <Tile art={art} /><span>{name}</span><b>{reads ? votes[index] : "?"}</b>
            </div>
          ))}
        </div>
        <div className="say" aria-live={playing ? "off" : "polite"}>
          <Icon name="eye" />
          {reads
            ? <span><b>{votes[favourite]} of {total} tickets back “{sample.answers[favourite]?.name}”.</b> The company never listed that spot. Somebody in the crowd did.</span>
            : <span><b>{total} sealed tickets.</b> People can read the answers and the prize. Which answer each ticket backs, they can only guess.</span>}
        </div>
      </BoardFrame>
    </div></section>
  );
}

/** Two elements, because the reveal and the two views both write a class. */
function BoardFrame({ boardRef, reads, children }: {
  boardRef: React.RefObject<HTMLDivElement | null>; reads: boolean; children: React.ReactNode;
}) {
  return <div data-r style={{ "--i": 2 }}><div className={`board ${reads ? "reads" : ""}`} ref={boardRef}>{children}</div></div>;
}
