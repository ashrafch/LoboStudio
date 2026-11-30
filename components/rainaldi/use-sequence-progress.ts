"use client";

import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import { useMotionValue } from "motion/react";

// The sticky board travels from its header inset to the bottom of the section.
// Cache those layout bounds; scroll and the renderer read only the scroll offset.
export function useSequenceProgress(
  host: RefObject<HTMLElement | null>,
  editorial: boolean,
  debug: boolean,
) {
  const progress = useMotionValue(0);
  const bounds = useRef({ start: 0, distance: 1 });
  const read = useCallback(() => {
    const { start, distance } = bounds.current;
    const p = Math.max(0, Math.min(1, (window.scrollY - start) / distance));
    progress.set(p);
    return p;
  }, [progress]);
  useLayoutEffect(() => {
    const node = host.current;
    if (!node) return;
    const header = document.querySelector(".site-header");
    function measure() {
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const inset = editorial
        ? (header?.getBoundingClientRect().height ?? 80)
        : 80;
      bounds.current = {
        start: rect.top + window.scrollY - inset,
        distance: Math.max(1, rect.height - window.innerHeight + inset),
      };
      read();
    }
    measure();
    if (debug) performance.mark("rainaldi:hydrated-scroll-measured");
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (header) observer.observe(header);
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("pageshow", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pageshow", measure);
    };
  }, [host, editorial, read, debug]);
  return { progress, read };
}
