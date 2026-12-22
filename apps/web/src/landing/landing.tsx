import { NAME, REPO } from "@market/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import "../styles/landing.css";
import { Icon, Logo, Mark } from "../ui/icons.tsx";
import { Hero } from "./hero.tsx";
import { How, Lit } from "./how.tsx";
import { useReveal, useScroll } from "./motion.ts";
import { PrintedReceipt, Playground } from "./playground.tsx";
import { Views } from "./views.tsx";

function Nav() {
  const [solid, setSolid] = useState(false);
  useScroll(() => setSolid(scrollY > 8));
  return (
    <header className={`nav ${solid ? "solid" : ""}`}><div className="wrap">
      <a className="logo" href="#home" aria-label={`${NAME} home`}><Logo /></a>
      <nav className="nav-links" aria-label="Sections"><a href="#views">Who sees what</a><a href="#how">How it works</a><a href="#try">Payout calculator</a><a href="#limits">Rules and limits</a></nav>
      <div className="nav-r">
        <a className="gh" href={REPO} aria-label="Source on GitHub"><Icon name="gh" /></a>
        <Link className="btn btn-y btn-sm" to="/markets">Open the market<Icon name="arrow" /></Link>
      </div>
    </div></header>
  );
}

const Point = ({ order, title, children }: { order: number; title: string; children: ReactNode }) => (
  <li data-r style={{ "--i": order }}><Icon name="check" /><span><b>{title}</b> {children}</span></li>
);

function Receipt() {
  return (
    <section className="sec" id="receipt"><div className="wrap rc-grid">
      <div>
        <h2 className="h2" data-r>Every dollar has a line.</h2>
        <p className="sub" data-r style={{ "--i": 1 }}>What goes in is the prize and the tickets. What comes out is paid, returned or destroyed. The contract ends on zero.</p>
        <ul className="points">
          <Point order={2} title="A wrong guess costs half.">Enough to make people think first, and never the whole ticket.</Point>
          <Point order={3} title="Backing everything loses money.">Winnings are capped, so covering every answer always costs at least a tenth.</Point>
          <Point order={4} title="We never hold a cent of it.">No fee, no admin key, and no address of ours in the payout.</Point>
        </ul>
      </div>
      <PrintedReceipt />
    </div></section>
  );
}

const KINDS: { title: string; text: string; lines: ReactNode }[] = [
  {
    title: "Where to go next", text: "A second shop, a tour stop, a quiet town for the office. Ask the people who live there, without telling the landlord.",
    lines: <><path d="M8 74h134M22 74V44h28v30M58 74V30h34v44M100 74V50h26v24" /><path d="M30 54h12M66 42h18M66 54h18M108 60h10" /><path className="y d" d="M75 30c-13-13-10-24 0-24s13 11 0 24z" /></>,
  },
  {
    title: "What to call it, what to build", text: "A name, a feature, a first line. Backers have to choose one and put money on it, so you hear what they mean.",
    lines: <><path d="M20 16h84l26 26-26 26H20z" /><circle cx="106" cy="42" r="5" /><path className="y d" d="M34 34h46M34 50h32" /></>,
  },
  {
    title: "Who to back", text: "A grant, a role, a stage slot. The answers are people, and picking one can pay them in the same step.",
    lines: <><circle cx="46" cy="30" r="13" /><path d="M22 74c0-17 10-26 24-26s24 9 24 26" /><circle cx="104" cy="34" r="10" /><path d="M86 74c0-14 7-21 18-21s18 7 18 21" /><path className="y d" d="M66 14l7 7 13-14" /></>,
  },
];

function ForWhom() {
  return (
    <section className="who sec" id="who"><div className="wrap">
      <h2 className="h2" data-r>Good questions have an answer somebody already knows.</h2>
      <p className="sub" data-r style={{ "--i": 1 }}>If it can be written in one line and you would pay to hear it first, it belongs here.</p>
      <div className="who-list">
        {KINDS.map(({ title, text, lines }) => (
          <div className="who-row" data-r key={title}><svg viewBox="0 0 150 84" aria-hidden="true">{lines}</svg><h3>{title}</h3><p>{text}</p></div>
        ))}
      </div>
    </div></section>
  );
}

const SURE = [
  "The prize is locked first, and can't be pulled once a ticket is in.",
  "While a market is open, only the person who asked can read a sealed ticket.",
  "If they never pick, every ticket goes back whole and they lose the prize.",
  "Nobody gains when you are wrong. The lost half is destroyed.",
];
const UNSURE = [
  "That the person asking is fair. They choose the winner, and could back their own choice. It costs them money, and it wastes yours.",
  "That your pick stays secret for good. The final pick opens every ticket.",
  "That there is always room. Tickets stop when the money staked equals the prize, until the creator adds more. A low ticket price lets more people in.",
  "That an account is a person. One person can hold two.",
  "Real money in this build. It runs on Testnet with test dollars.",
];

function Limits() {
  return (
    <section className="sec" id="limits" style={{ borderTop: "1px solid var(--line)" }}><div className="wrap">
      <h2 className="h2" data-r>What it promises, and what it can't.</h2>
      <div className="gt">
        <div className="yes" data-r style={{ "--i": 1 }}><h3>The contract makes sure</h3><ul>{SURE.map((line) => <li key={line}><Icon name="check" />{line}</li>)}</ul></div>
        <div className="no" data-r style={{ "--i": 2 }}><h3>It can't make sure</h3><ul>{UNSURE.map((line) => <li key={line}><Icon name="x" />{line}</li>)}</ul></div>
      </div>
    </div></section>
  );
}

const Belt = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 2400 62">{Array.from({ length: 20 }, (_, index) => <g key={index} transform={`translate(${index * 120 + 12} 0)`}>{children}</g>)}</svg>
);

function Closing() {
  return (
    <section className="cta" id="go">
      <div className="wrap">
        <h2 className="h2" data-r>Somebody out there already knows.</h2>
        <p className="sub" data-r style={{ "--i": 1 }}>Put a prize on the question and let them tell you, quietly.</p>
        <div className="cta-row" data-r style={{ "--i": 2 }}>
          <Link className="btn btn-k" to="/ask">Ask a question<Icon name="arrow" /></Link>
          <Link className="btn btn-kg" to="/markets">Back an answer</Link>
        </div>
      </div>
      <div className="belt" aria-hidden="true">
        <div className="half l"><Belt><rect width="96" height="60" y="1" rx="5" fill="#15130A" /><path d="m4 6 44 31L92 6" fill="none" stroke="#F5C400" strokeWidth="3.500" /></Belt></div>
        <div className="half r"><Belt><rect width="94" height="58" x="1" y="2" rx="5" fill="#F1ECDF" stroke="#15130A" strokeWidth="2.500" /><path d="M16 22h52M16 38h34" stroke="#15130A" strokeWidth="5" /></Belt></div>
        <span className="floor" /><div className="boxy"><Mark /></div>
      </div>
    </section>
  );
}

export default function Landing() {
  const page = useRef<HTMLDivElement>(null);
  const { hash } = useLocation();
  useReveal(page);
  // A link such as /#limits arrives before the section exists.
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  return (
    <div className="land" ref={page}>
      <Nav />
      <main id="home">
        <Hero />
        <Views />
        <Lit text="Ask in public and everyone repeats the first loud answer while your rivals take notes. Ask in private and you only hear from people you already know. The one who has the answer is somewhere in between, with no reason to speak up. So give them one, and an envelope." />
        <How />
        <Playground />
        <Receipt />
        <ForWhom />
        <Limits />
        <Closing />
      </main>
      <footer><div className="wrap">
        <div className="f-grid">
          <a className="logo" href="#home" aria-label={`${NAME} home`}><Logo /></a>
          <div className="f-links"><Link to="/markets">Markets</Link><Link to="/ask">Ask a question</Link><Link to="/positions">Your positions</Link><Link to="/try">Try it in a minute</Link><Link to="/cheat">Try to cheat</Link><Link to="/limits">Rules and limits</Link></div>
        </div>
        <p className="f-note">The coffee cart question on this page is a sample. Every market behind it is real and runs on Stellar Testnet with test money, which is worth nothing.</p>
      </div></footer>
    </div>
  );
}
