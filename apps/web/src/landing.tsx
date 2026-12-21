import { useEffect, useRef, useState } from "react";
import { LandingHero, WatchFifthRider } from "./landing-hero";
import { LandingHow, LitParagraph } from "./landing-how";
import { Audience, ExampleReceipt, LandingClose, LandingFooter, LandingNav, RunIt } from "./landing-sections";
import { Playground } from "./playground";
import "./landing.css";

export function Landing() {
  const page = useRef<HTMLDivElement>(null);
  const lanes = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [solid, setSolid] = useState(() => window.scrollY > 8);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: .12 });
    page.current?.querySelectorAll("[data-r], .receipt").forEach((element) => observer.observe(element));
    const update = () => setSolid(window.scrollY > 8);
    addEventListener("scroll", update, { passive: true });
    return () => {
      removeEventListener("scroll", update);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div className="landing" ref={page}>
    <div className={ready ? "ready" : ""}>
      <LandingNav solid={solid} />
      <a className="skip-link" href="#top">Skip to content</a>
      <main id="top">
        <LandingHero />
        <WatchFifthRider />
        <LitParagraph />
        <LandingHow />
        <Playground />
        <ExampleReceipt />
        <Audience />
        <RunIt />
        <LandingClose lanes={lanes} />
      </main>
      <LandingFooter />
    </div>
  </div>;
}
