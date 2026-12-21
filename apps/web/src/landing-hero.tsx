import { useEffect, useRef, useState } from "react";
import { preview, select } from "@jitney/core";
import { Button, Hint, Odometer, amount, hintText } from "./components";
import { Icon } from "./icon";
import { exampleCaps, examplePaid, exampleQuote, exampleSeats, order } from "./landing-example";
import { FareLines } from "./landing-sections";
import { useInView, useReducedMotion } from "./motion";
import { SeatStage } from "./seat-stage";

export function LandingHero() {
  const hero = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lines = useRef<SVGSVGElement>(null);
  const visible = useInView(hero);
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = canvas.current;
    const title = heading.current;
    const section = hero.current;
    const context = element?.getContext("2d");
    if (!element || !title || !section || !context) return;
    let width = 0;
    let height = 0;
    let frame = 0;
    const start = performance.now();
    const style = getComputedStyle(section);
    const yellow = style.getPropertyValue("--y");
    const line = style.getPropertyValue("--line2");
    const ink = style.getPropertyValue("--ink3");
    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      if (!width) return;
      const step = width < 640 ? 10 : 13;
      const square = step - 4;
      const clear = width < 640 ? .5 : .19;
      for (let i = 0; i <= Math.ceil(width / step); i++) {
        const x = i * step;
        const u = x / width;
        const center = height / 2 + Math.sin(u * 5.2 + time * .00035) * height * .12
          + Math.sin(u * 13 - time * .0006) * height * .04 + (u - .5) * height * .14;
        const span = Math.round(height * (.16 + .07 * (1 + Math.sin(u * 9 + time * .0009))) / step);
        const distance = Math.abs(u - .5);
        const fade = distance < clear ? .12 : distance < clear + .07 ? .32 : distance < clear + .15 ? .62 : 1;
        for (let j = -span; j <= span; j++) {
          const core = Math.abs(j) <= Math.max(1, Math.round(span * .45));
          context.globalAlpha = (core ? .92 : .7) * fade;
          context.fillStyle = core ? yellow : line;
          context.beginPath();
          context.roundRect(x, center + j * step - square / 2, square, square, 2);
          context.fill();
        }
        context.globalAlpha = .45 * fade;
        context.fillStyle = ink;
        const wick = (span + 1.6 + Math.sin(i * 1.7) * 1.1) * step;
        context.fillRect(x + square / 2 - .5, center - wick, 1, step * .9);
        context.fillRect(x + square / 2 - .5, center + wick - step * .9, 1, step * .9);
      }
      context.globalAlpha = 1;
    };
    const measure = () => {
      const heroBounds = section.getBoundingClientRect();
      const titleBounds = title.getBoundingClientRect();
      section.style.setProperty("--bt", `${titleBounds.top - heroBounds.top + titleBounds.height * .6}px`);
      const pixelRatio = Math.min(2, devicePixelRatio || 1);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = Math.round(width * pixelRatio);
      element.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      draw(reduced ? 0 : performance.now() - start);
    };
    const run = (now: number) => {
      draw(now - start);
      frame = requestAnimationFrame(run);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    observer.observe(title);
    measure();
    if (visible && !reduced) frame = requestAnimationFrame(run);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [visible, reduced]);

  useEffect(() => {
    if (visible && !reduced) lines.current?.unpauseAnimations();
    else lines.current?.pauseAnimations();
  }, [visible, reduced]);

  return <section className={`hero ${visible ? "moving" : "still"}`} id="hero" ref={hero}>
    <FareLines lines={lines} reduced={reduced} />
    <canvas className="seatband" ref={canvas} aria-hidden="true" />
    <div className="hero-in">
      <h1 className="h1" ref={heading}>
        <span className="ln"><span style={order(0)}>Name your max.</span></span>
        <span className="ln"><span style={order(1)}><span className="blk">Ride for less.</span></span></span>
      </h1>
      <p className="lede" data-r="" style={order(3)}>Every rider locks the most they'll pay. A Soroban contract seats the biggest group that can split the fare, pays the driver, and sends everyone the difference.</p>
      <p className="facts-line" data-r="" style={order(4)}><span>Stellar Testnet</span><span>Open source</span><span>No wallet needed to try</span></p>
      <div className="cta-row" data-r="" style={order(5)}>
        <Button to="/app?replay=1">Replay the fifth rider<Icon name="arrow" /></Button>
        <Button to="/new" tone="g">Start a trip</Button>
      </div>
    </div>
    <span className="scroll-cue" aria-hidden="true" />
  </section>;
}

const phases = [
  { count: 0, offset: -1150, delay: 60 },
  { count: 0, offset: 0, delay: 1500 },
  { count: 1, offset: 0, delay: 1500 },
  { count: 2, offset: 0, delay: 1500 },
  { count: 3, offset: 0, delay: 2300 },
  { count: 4, offset: 0, delay: 1500 },
  { count: 5, offset: 0, delay: 2300 },
  { count: 5, offset: 0, delay: 3600, settled: true },
  { count: 5, offset: 1250, delay: 1700, settled: true },
];

export function WatchFifthRider() {
  const stage = useRef<HTMLDivElement>(null);
  const visible = useInView(stage);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const phase = phases[reduced ? 7 : index];
  useEffect(() => {
    if (!visible || reduced) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % phases.length), phase.delay);
    return () => window.clearTimeout(timer);
  }, [visible, reduced, phase.delay, index]);

  const caps = exampleCaps.slice(0, phase.count);
  const result = preview(exampleQuote, caps, exampleSeats);
  const locked = caps.reduce((total, cap) => total + cap, 0n);
  const selection = select(exampleQuote, caps, exampleSeats);
  const refunds = caps.map((cap, rider) => cap - selection.charges[rider]);
  const receiving = refunds.flatMap((refund, rider) => refund ? [rider + 1] : []);
  const refundLog = receiving.length
    ? `, riders ${receiving[0]} to ${receiving.at(-1)} get ${amount(refunds[receiving[0] - 1])} back` : "";
  const share = result.seatedIfClosedNow ? amount(result.maxShareIfClosedNow) : null;
  return <section className="watch sec" id="watch">
    <div className="wrap watch-grid">
      <div>
        <h2 className="h2" data-r="">Watch the fifth rider.</h2>
        <p className="sub" data-r="" style={order(1)}>A 60 JNY trip with five seats. Three riders can pay 20, so three sit. A fourth says 12 and waits. The fifth says 12 too, and now all five ride for 12 each.</p>
        <ul className="legend" data-r="" style={order(2)}>
          <li><i className="a" />Waiting: their max is locked, no seat yet</li>
          <li><i className="b" />Seated: the number is what they pay</li>
          <li><i className="c">+{amount(exampleCaps[0] - select(exampleQuote, exampleCaps, exampleSeats).charges[0])}</i>What comes back to them at close</li>
        </ul>
      </div>
      <div className="rig" data-r="" style={order(2)}>
        <div className="meter">
          <div className="meter-l"><small>Per seat if it closed now</small><div className="big"><Odometer value={share} /><span className="unit">JNY</span></div></div>
          <div className="facts">
            <div className="fact"><small>Seated</small><b>{result.seatedIfClosedNow} / {exampleSeats}</b></div>
            <div className="fact"><small>Locked</small><b>{amount(locked)}</b></div>
            <div className="fact"><small>Quote</small><b>{amount(exampleQuote)}</b></div>
          </div>
          <div className="log mono">› {phase.settled
            ? <>close() <b>→ operator +{amount(examplePaid)}{refundLog}</b></>
            : phase.count ? <>join(rider {phase.count}, max {amount(caps[phase.count - 1])}) <b>→ {share ? `${result.seatedIfClosedNow} seated at ${share}` : "no group yet"}</b></>
              : `create_trip(quote ${amount(exampleQuote)}, seats ${exampleSeats})`}</div>
        </div>
        <div className="stage-box sbox" ref={stage}>
          <SeatStage quote={exampleQuote} capacity={exampleSeats} riders={exampleCaps.map((cap, rider) => ({ cap, present: rider < phase.count }))}
            offsetX={phase.offset} settled={phase.settled} instant={index === 0 && !reduced} />
        </div>
        <Hint className={`hint${phase.count < 3 || phase.settled ? " hide" : ""}`}>{hintText(exampleQuote, caps, exampleSeats)}</Hint>
      </div>
    </div>
  </section>;
}
