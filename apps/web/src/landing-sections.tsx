import { Link } from "react-router-dom";
import type { CSSProperties, RefObject } from "react";
import { Icon } from "./icon";
import { jitneyId, tokenId, deployment } from "./network";
import { useCopy, Toast } from "./components";
import { useInView } from "./motion";
import { order, receiptRows } from "./landing-example";

export function LandingNav({ solid }: { solid: boolean }) {
  return <header className={solid ? "nav solid" : "nav"}>
  <div className="wrap">
    <a className="logo" href="#top" aria-label="Jitney home"><Icon name="logo" />Jitney</a>
    <nav className="nav-links" aria-label="Sections">
      <a href="#how">How it works</a>
      <a href="#try">Try the math</a>
      <a href="#receipt">Receipts</a>
      <a href="#who">Who it's for</a>
    </nav>
    <div className="nav-r">
      <a className="gh" href="https://github.com/ELLA0VICTOR/jitney" aria-label="Source on GitHub"><Icon name="gh" /></a>
      <Link className="btn btn-y btn-sm" to="/app">Open the app<Icon name="arrow" /></Link>
    </div>
  </div>
</header>;
}

export function FareLines({ lines, reduced }: { lines: RefObject<SVGSVGElement | null>; reduced: boolean }) {
  return <svg className="lines" ref={lines} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path id="r1" d="M-60 700C160 690 300 560 470 540S760 610 940 560 1160 360 1320 330 1460 350 1520 340"/>
    <path id="r2" d="M-60 230C200 250 360 170 600 190S980 300 1180 250 1400 140 1520 150"/>
    <path d="M140 -30C170 150 320 240 340 390S250 720 330 940"/>
    <path d="M1090 -30C1060 150 1150 270 1120 430S980 720 1040 940"/>
    <path d="M-60 470C220 470 330 400 520 410S900 470 1100 450 1380 380 1520 400"/>
    <path d="M560 940C610 790 740 740 920 730S1260 790 1520 760"/>
    <path className="rt" style={{ "--len": "1900" } as CSSProperties} d="M-60 700C160 690 300 560 470 540S760 610 940 560 1160 360 1320 330 1460 350 1520 340"/>
    <path className="rt2" d="M-60 230C200 250 360 170 600 190S980 300 1180 250 1400 140 1520 150"/>
    <circle cx="470" cy="540" r="5"/><circle cx="940" cy="560" r="5"/><circle cx="1320" cy="330" r="5"/><circle cx="340" cy="390" r="4"/><circle cx="600" cy="190" r="4"/><circle cx="1120" cy="430" r="4"/><circle cx="920" cy="730" r="4"/><circle cx="1180" cy="250" r="4"/>
    {!reduced && <g className="riders">
      <circle className="rider" r="4"><animateMotion dur="14s" repeatCount="indefinite" begin="1s"><mpath href="#r1"/></animateMotion></circle>
      <circle className="rider" r="4"><animateMotion dur="14s" repeatCount="indefinite" begin="5.5s"><mpath href="#r1"/></animateMotion></circle>
      <circle className="rider" r="3.5"><animateMotion dur="18s" repeatCount="indefinite" begin="2.5s"><mpath href="#r2"/></animateMotion></circle>
      <circle className="rider" r="3.5"><animateMotion dur="18s" repeatCount="indefinite" begin="10s"><mpath href="#r2"/></animateMotion></circle>
    </g>}
  </svg>;
}

export function ExampleReceipt() {
  return <section className="sec" id="receipt">
  <div className="wrap rc-grid">
    <div>
      <h2 className="h2" data-r="">Every unit accounted for.</h2>
      <p className="sub" data-r="" style={{ "--i": "1" } as CSSProperties}>Shares are split to the smallest unit of the token. What riders locked always equals what the operator received plus what came back.</p>
      <ul className="points">
        <li data-r="" style={{ "--i": "2" } as CSSProperties}><Icon name="check" /><span><b>Nobody pays above their max.</b> A seat costs the quote divided by the group, rounded up by at most one unit.</span></li>
        <li data-r="" style={{ "--i": "3" } as CSSProperties}><Icon name="check" /><span><b>Refunds go to the rider only.</b> Anyone can trigger a claim, but the money only moves to the address that pledged it.</span></li>
        <li data-r="" style={{ "--i": "4" } as CSSProperties}><Icon name="check" /><span><b>One claim per pledge.</b> A second claim is rejected by the contract and moves nothing.</span></li>
      </ul>
    </div>
    <div className="receipt">
      <svg className="edge t" viewBox="0 0 440 10" preserveAspectRatio="none"><path d="M0 10V5l10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5V10z"/></svg>
      <div className="rc-h"><b>Meetup shuttle</b><small>Example trip, settled on close</small></div>
      {receiptRows.map(([label, value, className], index) => <div key={label} className={"rl " + (className ?? "")} style={order(index)}>
        <span>{label}</span><b className={value.startsWith("+") ? "g" : undefined}>{value}</b>
      </div>)}
      <div className="stamp">Second claim rejected<small>Nothing moved</small></div>
      <svg className="edge b" viewBox="0 0 440 10" preserveAspectRatio="none"><path d="M0 10V5l10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5V10z"/></svg>
    </div>
  </div>
</section>;
}

export function Audience() {
  return <>
<section className="who sec" id="who">
  <div className="wrap">
    <h2 className="h2" data-r="">Built for groups that already hold dollars on chain.</h2>
    <p className="sub" data-r="" style={{ "--i": "1" } as CSSProperties}>The first riders are people who meet around crypto anyway and keep sharing the same rides and rooms.</p>
    <div className="who-list">
      <div className="who-row" data-r="">
        <svg viewBox="0 0 150 84" aria-hidden="true"><rect x="10" y="22" width="110" height="40" rx="9"/><path d="M100 22v40M10 44h90"/><circle cx="36" cy="66" r="7"/><circle cx="96" cy="66" r="7"/><path className="y d" d="M4 78h142"/></svg>
        <h3>Meetup shuttles</h3>
        <p>A ride home after the evening session, booked once the group is real instead of on one person's card.</p>
      </div>
      <div className="who-row" data-r="">
        <svg viewBox="0 0 150 84" aria-hidden="true"><path d="M20 56l10-22h70l14 22"/><rect x="12" y="56" width="116" height="14" rx="5"/><circle cx="38" cy="72" r="6"/><circle cx="104" cy="72" r="6"/><path className="y d" d="M12 20c30-14 80-14 120 0"/><circle className="y" cx="132" cy="20" r="3"/></svg>
        <h3>Conference cars</h3>
        <p>Airport to venue with people you met in the group chat, and a price that drops each time someone joins.</p>
      </div>
      <div className="who-row" data-r="">
        <svg viewBox="0 0 150 84" aria-hidden="true"><path d="M20 74V36l55-24 55 24v38z"/><path d="M60 74V52h30v22"/><rect x="34" y="42" width="14" height="12" rx="2"/><rect x="102" y="42" width="14" height="12" rx="2"/><path className="y d" d="M8 78h134"/></svg>
        <h3>Team apartments</h3>
        <p>A hackathon team splitting a fixed-price place, where the room only gets booked if enough people commit.</p>
      </div>
    </div>
  </div>
</section>
<section className="sec" style={{ borderTop: "1px solid var(--line)" } as CSSProperties}>
  <div className="wrap">
    <h2 className="h2" data-r="">What Jitney promises, and what it doesn't.</h2>
    <div className="gt">
      <div className="yes" data-r="" style={{ "--i": "1" } as CSSProperties}>
        <h3>The contract guarantees</h3>
        <ul>
          <li><Icon name="check" />The largest group that can split the quote within everyone's max gets seated.</li>
          <li><Icon name="check" />The operator gets exactly the quote, or nothing if no group can fund it.</li>
          <li><Icon name="check" />Closing is open to anyone after the deadline, so no organizer can stall it.</li>
          <li><Icon name="check" />No admin key. Nothing about a trip can change after the first pledge.</li>
        </ul>
      </div>
      <div className="no" data-r="" style={{ "--i": "2" } as CSSProperties}>
        <h3>It does not promise</h3>
        <ul>
          <li><Icon name="x" />That the ride shows up. The operator is paid at close, so trust in the operator stays.</li>
          <li><Icon name="x" />Privacy. Pledges are public on chain, like any Stellar transfer.</li>
          <li><Icon name="x" />Real money in this build. JNY is a Testnet demo token with a public faucet.</li>
          <li><Icon name="x" />That an address is a person. One person can pledge from two wallets.</li>
        </ul>
      </div>
    </div>
  </div>
</section>
  </>;
}

const demoCommand = "git clone https://github.com/ELLA0VICTOR/jitney && cd jitney && npm install && npm run demo";
export function RunIt() {
  const { feedback, copy } = useCopy();
  const copyButton = (value: string, label: string) => <button type="button" className="copy" onClick={() => void copy(value, label)}><Icon name="copy" /><span>Copy</span></button>;
  return <>
<section className="proof sec" id="proof">
  <div className="wrap">
    <h2 className="h2" data-r="">Run it yourself.</h2>
    <p className="sub" data-r="" style={{ "--i": "1" } as CSSProperties}>One command makes fresh Testnet accounts, plays the fifth rider, an unfunded trip and a waitlist, then checks every balance.</p>
    <div className="term" data-r="" style={{ "--i": "2" } as CSSProperties}>
      <div className="term-h"><span>Terminal</span>{copyButton(demoCommand, "Command copied")}</div>
<pre className="mono"><span className="p">$</span> git clone https://github.com/ELLA0VICTOR/jitney &amp;&amp; cd jitney
<span className="p">$</span> npm install
<span className="p">$</span> npm run demo</pre>
    </div>
    <div className="ids" data-r="" style={{ "--i": "3" } as CSSProperties}>
      <div className="id-row"><span>Jitney contract</span><code>{jitneyId}</code>{copyButton(jitneyId, "Contract ID copied")}</div>
      <div className="id-row"><span>JNY token</span><code>{tokenId}</code>{copyButton(tokenId, "Token ID copied")}</div>
      <div className="id-row"><span>Network</span><code>Stellar Testnet</code><span></span></div>
    </div>
  </div>
</section>
  <Toast>{feedback}</Toast>
  </>;
}

export function LandingClose({ lanes }: { lanes: RefObject<HTMLDivElement | null> }) {
  const moving = useInView(lanes);
  return <section className="cta" id="go">
  <div className="wrap">
    <h2 className="h2" data-r="">Get the group in. Let the price fall.</h2>
    <p className="sub" data-r="" style={{ "--i": "1" } as CSSProperties}>Set the quote, the seats and the deadline, then share the link. The contract handles who's in and what everyone pays.</p>
    <div className="cta-row" data-r="" style={{ "--i": "2" } as CSSProperties}>
      <Link className="btn btn-k" to="/new">Start a trip<Icon name="arrow" /></Link>
      <Link className="btn btn-kg" to="/app">Replay the fifth rider</Link>
    </div>
  </div>
  <div ref={lanes} className={moving ? "lanes" : "lanes still"} aria-hidden="true">
    <svg className="dash" width="3200" height="8"><defs><pattern id="dash" width="96" height="8" patternUnits="userSpaceOnUse"><rect width="52" height="8" rx="2" fill="#15130A"/></pattern></defs><rect width="3200" height="8" fill="url(#dash)"/></svg>
    <svg className="bus" viewBox="0 0 110 60"><rect x="2" y="6" width="104" height="44" rx="10" fill="#15130A"/><rect x="80" y="12" width="20" height="18" rx="3" fill="#F5C400"/><rect x="12" y="12" width="14" height="12" rx="2" fill="#F5C400"/><rect x="32" y="12" width="14" height="12" rx="2" fill="#F5C400"/><rect x="52" y="12" width="14" height="12" rx="2" fill="#F5C400"/><circle cx="26" cy="50" r="8" fill="#15130A" stroke="#F5C400" strokeWidth="3"/><circle cx="84" cy="50" r="8" fill="#15130A" stroke="#F5C400" strokeWidth="3"/></svg>
  </div>
</section>;
}

export function LandingFooter() {
  const livePath = deployment.seeded?.open ? "/t/" + deployment.seeded.open : "/app";
  const receiptPath = deployment.seeded?.settled ? "/t/" + deployment.seeded.settled + "/receipts" : "/app";
  return <footer>
  <div className="wrap">
    <div className="f-grid">
      <a className="logo" href="#top"><Icon name="logo" />Jitney</a>
      <div className="f-links"><Link to="/new">Start a trip</Link><Link to={livePath}>Live trip</Link><Link to={receiptPath}>Receipts</Link><Link to="/about">About and limits</Link><a href="https://github.com/ELLA0VICTOR/jitney">GitHub</a></div>
    </div>
    <p className="f-note">Jitney is a hackathon build for Stellar Hacks: Full Orbit. It runs on Stellar Testnet with a demo token; no real money moves.</p>
  </div>
</footer>;
}
