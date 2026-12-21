import { useEffect, useState, type RefObject } from "react";

const motionPreference = "(prefers-reduced-motion: reduce)";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => matchMedia(motionPreference).matches);
  useEffect(() => {
    const media = matchMedia(motionPreference);
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function useInView(ref: RefObject<Element | null>) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    let intersecting = false;
    const update = () => setVisible(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      update();
    });
    observer.observe(ref.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [ref]);
  return visible;
}

export function useScrollProgress(ref: RefObject<HTMLElement | null>, update: (top: number, height: number, viewport: number) => void) {
  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    let frame = 0;
    let start = 0;
    let height = 0;
    let viewport = 0;
    const paint = () => {
      frame = 0;
      update(start - window.scrollY, height, viewport);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const measure = () => {
      const rect = section.getBoundingClientRect();
      start = rect.top + window.scrollY;
      height = rect.height;
      viewport = window.innerHeight;
      queue();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    observer.observe(document.body);
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
    };
  }, [ref, update]);
}
