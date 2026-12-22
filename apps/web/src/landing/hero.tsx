import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../ui/icons.tsx";
import { calm } from "./motion.ts";
import { hash } from "./sample.ts";

const YELLOW: Colour = [245, 196, 0];
const SEALED: Colour = [38, 36, 31];
type Colour = [number, number, number];
const blend = (from: Colour, to: Colour, share: number) =>
  `rgb(${from.map((value, at) => Math.round(value + ((to[at] ?? 0) - value) * share)).join()})`;

/** A crowd of sealed envelopes goes in on the left, and a sorted answer comes out on the right. */
function drawBand(pen: CanvasRenderingContext2D, width: number, height: number, time: number) {
  pen.clearRect(0, 0, width, height);
  const small = width < 640;
  const step = small ? 21 : 30;
  const w = step - 7;
  const h = Math.round(w * 0.66);
  const gap = h + (small ? 4 : 5);
  const moved = time * 0.014;
  const shift = Math.floor(moved / step);
  for (let column = -1; column < Math.ceil(width / step) + 2; column += 1) {
    const x = column * step + (moved % step);
    const along = (x + w / 2) / width;
    const id = column - shift;
    const ramp = Math.min(1, Math.max(0, (along - 0.4) / 0.22));
    const sorted = ramp * ramp * (3 - 2 * ramp);
    const middle = height / 2 + Math.sin(along * 4.6 + time * 0.0003) * height * 0.05 - (along - 0.5) * height * 0.06;
    const crowd = small ? 5 : 6;
    const count = crowd + (1 + (hash(`c${id}`) % 9) - crowd) * sorted;
    const fromCentre = Math.abs(along - 0.5);
    const edge = small ? 0.5 : 0.2;
    const fade = fromCentre < edge ? (small ? 0.42 : 0.13) : fromCentre < edge + 0.06 ? 0.34 : fromCentre < edge + 0.12 ? 0.66 : 1;
    for (let row = 0; row < Math.ceil(count); row += 1) {
      const wobble = (1 - sorted) * ((hash(`${id}.${row}`) % 9) - 4) * 0.55;
      const y = middle + gap * 3.2 - row * gap - h + wobble;
      const alpha = Math.min(1, count - row) * fade;
      pen.globalAlpha = alpha;
      pen.fillStyle = blend(SEALED, YELLOW, sorted);
      pen.beginPath();
      pen.roundRect(x, y, w, h, 2);
      pen.fill();
      pen.lineWidth = 1.1;
      if (sorted < 0.98) {
        pen.globalAlpha = alpha * (1 - sorted);
        pen.strokeStyle = "#8C8678";
        pen.stroke();
        pen.beginPath();
        pen.moveTo(x + 1, y + 1.5);
        pen.lineTo(x + w / 2, y + h * 0.62);
        pen.lineTo(x + w - 1, y + 1.5);
        pen.stroke();
      }
      if (sorted > 0.1) {
        pen.globalAlpha = alpha * sorted;
        pen.fillStyle = "#15130A";
        pen.fillRect(x + w * 0.2, y + h * 0.36, w * 0.45, 1.6);
        pen.fillRect(x + w * 0.2, y + h * 0.62, w * 0.28, 1.6);
      }
    }
  }
  pen.globalAlpha = 1;
}

function Band() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const band = canvas.current;
    const hero = band?.parentElement;
    const pen = band?.getContext("2d");
    if (!band || !hero || !pen) return;
    const start = performance.now();
    let frame = 0;
    const draw = (now: number) => drawBand(pen, band.clientWidth, band.clientHeight, calm() ? 0 : now - start);
    const fit = () => {
      const title = hero.querySelector(".h1")?.getBoundingClientRect();
      const box = hero.getBoundingClientRect();
      if (title) hero.style.setProperty("--bt", `${title.top - box.top + title.height * 0.56}px`);
      const ratio = Math.min(2, devicePixelRatio || 1);
      band.width = band.clientWidth * ratio;
      band.height = band.clientHeight * ratio;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(performance.now());
    };
    const loop = (now: number) => { draw(now); frame = requestAnimationFrame(loop); };
    fit();
    void document.fonts.ready.then(fit);
    addEventListener("resize", fit);
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting && !calm()) frame = requestAnimationFrame(loop);
    });
    watcher.observe(band);
    return () => { cancelAnimationFrame(frame); watcher.disconnect(); removeEventListener("resize", fit); };
  }, []);
  return <canvas className="sendband" ref={canvas} aria-hidden="true" />;
}

export function Hero() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <section className={`hero ${ready ? "ready" : ""}`} id="hero">
      <svg className="lines" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M-60 810C160 800 300 725 470 718S760 770 940 735 1160 565 1320 510 1460 490 1520 480" />
        <path id="r2" d="M-60 210C200 230 360 150 600 170S980 280 1180 230 1400 120 1520 130" />
        <path d="M140 -30C170 150 320 240 340 390S250 720 330 940" />
        <path d="M1090 -30C1060 150 1150 270 1120 430S980 720 1040 940" />
        <path d="M560 940C610 850 740 815 920 810S1260 840 1520 800" />
        <path className="rt2" d="M-60 210C200 230 360 150 600 170S980 280 1180 230 1400 120 1520 130" />
        <g className="posts">
          {!calm() && [0, 9, 18].map((ahead) => (
            <g key={ahead}>
              <rect className="post" x="-8" y="-5.5" width="16" height="11" rx="1.5" />
              <path d="m-8-4.500 8 5.500 8-5.500" style={{ stroke: "#15130A", strokeWidth: 1.3 }} />
              <animateMotion dur="26s" begin={`${-ahead}s`} repeatCount="indefinite"><mpath href="#r2" /></animateMotion>
            </g>
          ))}
        </g>
      </svg>
      <Band />
      <div className="hero-in">
        <h1 className="h1">
          <span className="ln"><span style={{ "--i": 0 }}>Ask the crowd.</span></span>
          <span className="ln"><span style={{ "--i": 1 }}><span className="blk">Keep the answer.</span></span></span>
        </h1>
        <p className="lede" data-r style={{ "--i": 3 }}>Lock a prize behind any question. People back the answer they believe in with a sealed ticket. You read every ticket. Your rivals read none.</p>
        <p className="facts-line" data-r style={{ "--i": 4 }}><span>Stellar Testnet</span><span>Open source</span><span>No wallet needed to try</span></p>
        <div className="cta-row" data-r style={{ "--i": 5 }}>
          <Link className="btn btn-y" to="/try">Try it in a minute<Icon name="arrow" /></Link>
          <Link className="btn btn-g" to="/markets">See the open questions</Link>
        </div>
      </div>
      <span className="scroll-cue" aria-hidden="true" />
    </section>
  );
}
