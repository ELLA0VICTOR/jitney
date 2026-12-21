import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ceilShare, preview, select } from "@jitney/core";
import { amount, Odometer } from "./components";
import { Icon } from "./icon";
import { exampleBack, exampleCaps, exampleLocked, examplePaid, exampleQuote, exampleSeats, exampleSelection, order } from "./landing-example";
import { useInView, useReducedMotion, useScrollProgress } from "./motion";

export function FareLadder({ quote, seats, landing = false }: { quote: bigint; seats: number; landing?: boolean }) {
  return <>
    <div className={landing ? "ladder-t" : "lad-t"}>Price per seat by group size</div>
    {Array.from({ length: seats }, (_, index) => {
      const count = seats - index;
      const share = ceilShare(quote, count);
      const width = quote ? Number(share * 10_000n / quote) / 100 : 0;
      const style = { "--i": index, "--w": `${width}%` } as CSSProperties;
      return <div className={`lad${index === 0 ? " best" : ""}`} style={style} key={count}>
        <span>{count} {count === 1 ? "rider" : "riders"}</span>
        <span className="bar"><i style={landing ? {} : { width: `${width}%` }} /></span><b>{quote ? amount(share) : "–"}</b>
      </div>;
    })}
  </>;
}

const litCopy = "Someone always fronts the fare. They pay the driver, chase transfers for days, and quietly cover every rider who drops out. Jitney lets the price find the group instead, and nobody holds the money but the contract.".split(" ");

export function LitParagraph() {
  const section = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [lit, setLit] = useState(0);
  const update = useCallback((top: number, height: number, viewport: number) => {
    const progress = Math.min(1, Math.max(0, (viewport * .85 - top) / (height + viewport * .2)));
    setLit(Math.round(progress * litCopy.length * 1.15));
  }, []);
  useScrollProgress(section, update);
  return <section ref={section} className="lit" id="lit"><div className="wrap">
    <p>{litCopy.map((word, index) => <span className={reduced || index < lit ? "on" : undefined} key={index}>{word}{" "}</span>)}</p>
  </div></section>;
}

function Scan({ active, reduced }: { active: boolean; reduced: boolean }) {
  const [tick, setTick] = useState(0);
  const phases = [0, 1, 2, 3, 4, 5];
  const isFive = reduced || tick >= 4;
  const caps = exampleCaps.slice(0, isFive ? 5 : 4);
  const result = preview(exampleQuote, caps, exampleSeats);
  const selection = select(exampleQuote, caps, exampleSeats);
  const count = Math.min(caps.length, exampleSeats);
  const rows = Array.from({ length: count - selection.seated.length + 1 }, (_, index) => {
    const group = count - index;
    const share = ceilShare(exampleQuote, group);
    const eligible = caps.filter((cap) => cap >= share).length;
    return { group, share, eligible, ok: selection.seated.length === group };
  });
  useEffect(() => {
    if (!active || reduced) return;
    const delay = [750, 750, 2200, 120, 750, 3200][tick];
    const timer = window.setTimeout(() => setTick((value) => (value + 1) % phases.length), delay);
    return () => window.clearTimeout(timer);
  }, [active, reduced, tick, phases.length]);
  const showResult = reduced || tick >= (isFive ? 5 : 2);
  return <div className="scan">
    <div className="sc-caps">Locked maxes{caps.map((cap, index) => <span key={index} className={index === 4 ? "cap new" : "cap"}>{amount(cap)}</span>)}</div>
    <table className="sc-t"><thead><tr><th>Group</th><th>Each pays</th><th>Riders who can</th><th>Result</th></tr></thead>
      <tbody>{rows.map((row, index) => <tr key={row.group} className={`row ${row.ok ? "yes" : "no"}${reduced || isFive || index <= tick ? " on" : ""}`}>
        <td>{row.group} riders</td><td>{amount(row.share)}</td><td>{row.eligible} of {caps.length}</td>
        <td><span className={row.ok ? "ok" : "bad"}>{row.ok ? `Seat ${row.group}` : "Too few"}</span></td>
      </tr>)}</tbody>
    </table>
    <div className="sc-res">{showResult && <>{result.seatedIfClosedNow} seated at <span>{amount(result.maxShareIfClosedNow)} JNY</span> each</>}</div>
    <div className="sc-code mono">{showResult && `select(${amount(exampleQuote)}, [${caps.map(amount).join(", ")}], ${exampleSeats}) = ${selection.seated.length} seats`}</div>
  </div>;
}

function QuotePanel() {
  return <div className="ticket">
    <div className="tk-top"><div><small>Trip</small><b>Meetup shuttle</b></div><Icon name="logo" size={28} /></div>
    <div className="tk-grid">
      {[["Quote", `${amount(exampleQuote)} JNY`], ["Seats", exampleSeats], ["Joining closes", "18:00"], ["Trip closes", "19:00"]].map(([label, value]) =>
        <div className="tk-row" key={label}><small>{label}</small><b>{value}</b></div>)}
    </div>
    <FareLadder quote={exampleQuote} seats={exampleSeats} landing />
  </div>;
}

function PledgePanel({ active, reduced }: { active: boolean; reduced: boolean }) {
  const [locked, setLocked] = useState(0n);
  useEffect(() => {
    if (!active || reduced) return;
    const timer = window.setTimeout(() => setLocked(exampleLocked), 1500);
    return () => window.clearTimeout(timer);
  }, [active, reduced]);
  return <div className="vault">
    <div className="v-head"><span>Soroban contract</span><span className="mono">Example trip, open</span></div>
    {exampleCaps.map((cap, index) => <div className="v-row" key={index} style={order(index)}>
      <Icon name="lock" /><span>Rider {index + 1}</span><span /><b>{amount(cap)}</b>
    </div>)}
    <div className="v-foot"><span>Locked in the contract</span><b><Odometer value={amount(reduced || !active ? exampleLocked : locked)} /> <span className="vault-unit">JNY</span></b></div>
  </div>;
}

function PayoutPanel() {
  return <div className="pay">
    <div className="p-row op" style={order(0)}><span>Operator</span><span className="bar"><i style={{ width: "100%" }} /></span><b>{amount(examplePaid)}</b><b>paid</b></div>
    {exampleCaps.map((cap, index) => {
      const paid = exampleSelection.charges[index];
      const refund = cap - paid;
      const width = Number(paid * 100n / cap);
      return <div className="p-row" style={order(index + 1)} key={index}>
        <span>Rider {index + 1}</span><span className="bar"><i style={{ width: `${width}%` }} /><u style={{ width: `${100 - width}%` }} /></span>
        <b>{amount(paid)}</b><b className={refund ? "g" : undefined}>{refund ? "+" : ""}{amount(refund)}</b>
      </div>;
    })}
    <div className="p-sum"><b>{amount(exampleLocked)} locked = {amount(examplePaid)} paid + {amount(exampleBack)} back.</b> The contract ends holding nothing.</div>
  </div>;
}

function HowStep({ index, current, desktop, reduced, title, description, children }: {
  index: number; current: number; desktop: boolean; reduced: boolean; title: string; description: string;
  children: (active: boolean) => ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (visible && !desktop) setSeen(true);
  }, [visible, desktop]);
  const active = desktop ? current === index : seen || reduced;
  return <article ref={ref} className={`step${active ? " on" : ""}${desktop && current > index ? " past" : ""}`} data-step={index}>
    <h3>{title}</h3><p>{description}</p>
    <div className="panel"><div className="pbox">{children((desktop ? active : visible) && !reduced)}</div></div>
  </article>;
}

export function LandingHow() {
  const track = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const visible = useInView(track);
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState(0);
  const [desktop, setDesktop] = useState(() => window.innerWidth > 1000);
  const update = useCallback((top: number, height: number, viewport: number) => {
    const progress = Math.min(1, Math.max(0, -top / Math.max(1, height - viewport)));
    if (fill.current) fill.current.style.transform = `scaleY(${progress})`;
    setCurrent(Math.min(3, Math.floor(progress * 4)));
  }, []);
  useScrollProgress(track, update);
  useEffect(() => {
    const media = matchMedia("(min-width: 1001px)");
    const resize = () => setDesktop(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const state = { current, desktop, reduced };
  return <section className="how" id="how">
    <div className="wrap how-head">
      <h2 className="h2" data-r="">Four stops. One contract decides.</h2>
      <p className="sub" data-r="" style={order(1)}>The rules are fixed when the trip is created. After the first pledge, no one, including the organizer, can change the quote, the seats or the deadline.</p>
    </div>
    <div className="how-track" ref={track}><div className="how-pin"><div className="wrap" style={{ width: "100%" }}><div className="how-grid"><div className="route">
      <span className="route-fill" ref={fill} />
      <HowStep index={0} {...state} title="Post the quote" description="The organizer enters the operator's fixed price, the number of seats and when joining closes. Everyone can see what a seat costs at every group size.">{() => <QuotePanel />}</HowStep>
      <HowStep index={1} {...state} title="Lock your max" description="Each rider locks the most they'll pay. It sits in the contract, not with a person, and can be withdrawn freely until joining closes.">{(active) => <PledgePanel active={visible && active} reduced={reduced} />}</HowStep>
      <HowStep index={2} {...state} title="Anyone closes it" description="At the deadline, anyone can call close. The contract tries the biggest group first and seats the first one where enough riders can pay an equal share.">{(active) => <Scan active={visible && active} reduced={reduced} />}</HowStep>
      <HowStep index={3} {...state} title="Claim the difference" description="The operator receives exactly the quote. Every rider claims what they didn't spend, and if no group could afford it, everyone claims everything.">{() => <PayoutPanel />}</HowStep>
    </div></div></div></div></div>
  </section>;
}
