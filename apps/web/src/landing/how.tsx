import { useEffect, useRef, useState, type ReactNode } from "react";
import { UNIT, money } from "../lib/format.ts";
import { Tile } from "./art.tsx";
import { calm, useScroll } from "./motion.ts";
import { addedBy, favourite, hasPeriod, sample, settled } from "./sample.ts";

const isWide = () => innerWidth > 1_000;

/** A paragraph whose words light up as it scrolls by. */
export function Lit({ text }: { text: string }) {
  const box = useRef<HTMLElement>(null);
  const [lit, setLit] = useState(0);
  const words = text.split(" ");
  useScroll(() => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const share = calm() ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.85 - rect.top) / (rect.height + innerHeight * 0.2)));
    setLit(Math.round(share * words.length * 1.15));
  });
  return (
    <section className="lit" ref={box}><div className="wrap"><p>
      {words.map((word, index) => [<span key={index} className={index < lit ? "on" : ""}>{word}</span>, " "])}
    </p></div></section>
  );
}

function Question() {
  return (
    <div className="slip-q">
      <div className="qh"><span id="s-pic"><Tile art="cart" /></span><h4>{sample.question}</h4></div>
      <dl>
        <div><dt>Prize</dt><dd>{money(sample.prize)}</dd></div>
        <div><dt>One ticket</dt><dd>{money(sample.price)}</dd></div>
        <div><dt>Room for</dt><dd>{String(sample.prize / sample.price)} tickets</dd></div>
      </dl>
      <p>Opening answers</p>
      <div className="ts">{sample.answers.slice(0, sample.openings).map(({ art }, index) => <Tile key={art} art={art} order={index} />)}</div>
    </div>
  );
}

function AddedAnswer() {
  const added = sample.answers[favourite];
  return (
    <div className="card">
      {[0, 1, 3].flatMap((index) => sample.answers[index] ?? []).map(({ name, art }) => (
        <div className="lr" key={name}><Tile art={art} /><div>{name}<small>Opened with the question</small></div></div>
      ))}
      {added && (
        <div className="lr nw">
          <Tile art={added.art} />
          <div><b style={{ fontWeight: 600 }}>{added.name}</b><small>Added by {addedBy(favourite)}</small></div>
          <span className="rt">1 open ticket</span>
        </div>
      )}
    </div>
  );
}

function Sealing() {
  return (
    <div className="card duo">
      <div>
        <h4>On your device</h4>
        <div className="pic"><svg viewBox="0 0 190 150" aria-hidden="true">
          <g className="drop">
            <rect x="35" y="28" width="120" height="82" rx="5" fill="#F1ECDF" />
            {["Inside the", "night market"].map((line, index) => (
              <text key={line} x="95" y={60 + index * 18} textAnchor="middle" fontFamily="Funnel Display Variable,sans-serif" fontWeight="600" fontSize="14.5" fill="#17160F">{line}</text>
            ))}
          </g>
          <path d="M14 72v66a7 7 0 0 0 7 7h148a7 7 0 0 0 7-7V72l-81 48z" fill="#F5C400" />
          <circle className="wax" cx="95" cy="118" r="13" fill="#15130A" />
        </svg></div>
        <p>You write a pick and <b>seal it.</b></p>
      </div>
      <div>
        <h4>On the network</h4>
        <div className="pic"><svg viewBox="0 0 190 150" aria-hidden="true">
          <rect x="14" y="42" width="162" height="103" rx="7" fill="#1A1915" stroke="#827C70" strokeWidth="2" />
          <path d="m17 47 78 58 78-58" fill="none" stroke="#827C70" strokeWidth="2" />
          <circle cx="95" cy="105" r="13" fill="#F5C400" />
        </svg></div>
        <p>One ticket bought. <b>No name on it</b> for anyone but the creator.</p>
      </div>
    </div>
  );
}

function Payouts() {
  const { extra } = settled(favourite);
  const rows = ["Right, and first in", "Right, in the middle", "Right, near the end"]
    .flatMap((label, period) => (hasPeriod(favourite, period)
      ? [{ label, pays: sample.price + (extra[period] ?? 0n) }] : []));
  rows.push({ label: "Wrong", pays: sample.price / 2n });
  const most = Math.max(...rows.map(({ pays }) => Number(pays)));
  const share = (amount: bigint) => `${(Number(amount) / most) * 100}%`;
  return (
    <div className="card">
      {rows.map(({ label, pays }, index) => {
        const own = pays < sample.price ? pays : sample.price;
        return (
          <div className="pr" key={label} style={{ "--i": index }}>
            <span>{label}</span><b>{money(pays)}</b>
            <i><u className="c1" style={{ width: share(own) }} /><u className="c2" style={{ width: share(pays - own) }} /></i>
          </div>
        );
      })}
      <div className="pr fin" style={{ "--i": 5 }}><b>What a {money(5n * UNIT)} ticket pays.</b> The grey part is your own money back. The yellow part is prize.</div>
    </div>
  );
}

const STEPS: { title: string; text: string; panel: ReactNode }[] = [
  { title: "Ask, and lock a prize", panel: <Question />, text: "Write the question, open with the answers you already have, and set one ticket price for everybody. The prize goes into the contract before the first ticket, and its size sets how many tickets there is room for." },
  { title: "Anyone adds what you missed", panel: <AddedAnswer />, text: "Nobody approves it and nobody can block it. Adding an answer costs one ticket, and that first ticket is open, so whoever suggests it stands behind it." },
  { title: "Back one with a sealed ticket", panel: <Sealing />, text: "Your device locks your pick so that only the person who asked can open it. Everyone else sees that a ticket was bought. Early tickets count for more." },
  { title: "They pick, the contract pays", panel: <Payouts />, text: "After closing, the person who asked picks. That opens every ticket for everyone, so the count can be checked, and pays the ones who were right." },
];

export function How() {
  const track = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const [current, setCurrent] = useState(-1);
  const [met, setMet] = useState<ReadonlySet<number>>(new Set());

  useScroll(() => {
    if (!isWide() || !track.current || !fill.current) return;
    const top = track.current.getBoundingClientRect().top;
    const share = Math.min(1, Math.max(0, -top / (track.current.offsetHeight - innerHeight)));
    fill.current.style.height = `calc(${share} * (100% - 32px))`;
    setCurrent(Math.min(3, Math.floor(share * 4)));
  });

  // On a narrow screen the steps are a plain list, and each one plays when it scrolls into view.
  useEffect(() => {
    const steps = track.current?.querySelectorAll<HTMLElement>(".step") ?? [];
    const watcher = new IntersectionObserver((entries) => {
      if (isWide()) return;
      const seen = entries.filter((entry) => entry.isIntersecting).map((entry) => Number((entry.target as HTMLElement).dataset.step));
      if (seen.length) setMet((before) => new Set([...before, ...seen]));
    }, { threshold: 0.3 });
    steps.forEach((step) => watcher.observe(step));
    return () => watcher.disconnect();
  }, []);

  return (
    <section className="how" id="how">
      <div className="wrap how-head">
        <h2 className="h2" data-r>From a question to a paid answer.</h2>
        <p className="sub" data-r style={{ "--i": 1 }}>Four steps. A contract holds the money through all of them, so nobody has to trust us with it, or the person asking.</p>
      </div>
      <div className="how-track" ref={track}><div className="how-pin"><div className="wrap" style={{ width: "100%" }}><div className="how-grid"><div className="route">
        <span className="route-fill" ref={fill} />
        {STEPS.map(({ title, text, panel }, index) => (
          <article key={title} data-step={index}
            className={`step ${index === current || met.has(index) ? "on" : ""} ${index < current ? "past" : ""}`}>
            <h3>{title}</h3><p>{text}</p>
            <div className="panel"><div className="pbox">{panel}</div></div>
          </article>
        ))}
      </div></div></div></div></div>
    </section>
  );
}
