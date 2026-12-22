import { useEffect, useRef, useState, type RefObject } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Shows every `[data-r]` part and the receipt once they scroll into view. */
export function useReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const watcher = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in");
        watcher.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    root.current?.querySelectorAll("[data-r],.receipt").forEach((part) => watcher.observe(part));
    return () => watcher.disconnect();
  }, [root]);
}

/** Runs `work` now, and once per frame while the page scrolls or changes size. */
export function useScroll(work: () => void) {
  const latest = useRef(work);
  useEffect(() => { latest.current = work; });
  useEffect(() => {
    let waiting = 0;
    const onScroll = () => {
      if (waiting) return;
      waiting = requestAnimationFrame(() => { waiting = 0; latest.current(); });
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(waiting);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, []);
}

export function useVisible(target: RefObject<Element | null>, threshold = 0): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!target.current) return;
    const watcher = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting), { threshold });
    watcher.observe(target.current);
    return () => watcher.disconnect();
  }, [target, threshold]);
  return visible;
}
