"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { AnimatePresence, useIsPresent, usePresenceData } from "motion/react";
import * as m from "motion/react-m";
import { useReducedPreference } from "../motion/settings";
import { loboMarkPath, loboMarkVerticalBounds } from "./lobo-mark";
import type { LoadingPhase } from "./frame-protocol";
import styles from "./architectural-loader.module.css";

const loadingPhases = {
  startup: [0, "Caricamento del modello"],
  listening: [0.12, "Caricamento del modello"],
  "model-downloaded": [0.47, "Preparazione della scena"],
  "assets-decoded": [0.68, "Preparazione della scena"],
  "scene-initialized": [0.79, "Rendering dell’architettura"],
  "first-draw-submitted": [0.9, "Rendering dell’architettura"],
  "pipeline-ready": [0.96, "Rendering dell’architettura"],
  ready: [1, "Esperienza pronta"],
} as const satisfies Record<LoadingPhase, readonly [number, string]>;

function isolatePage(overlay: HTMLElement) {
  const previous = document.activeElement;
  const isolated: HTMLElement[] = [];

  // Keep the document scrollable while removing background hit and focus targets.
  for (
    let branch: HTMLElement | null = overlay;
    branch && branch !== document.body;
    branch = branch.parentElement
  ) {
    for (const sibling of branch.parentElement?.children ?? []) {
      if (
        sibling instanceof HTMLElement &&
        sibling !== branch &&
        !sibling.matches("script, style, link, template") &&
        !sibling.inert
      ) {
        sibling.inert = true;
        isolated.push(sibling);
      }
    }
  }
  overlay.focus({ preventScroll: true });

  return () => {
    for (const sibling of isolated) sibling.inert = false;
    if (
      previous instanceof HTMLElement &&
      previous !== document.body &&
      previous.isConnected &&
      (document.activeElement === overlay ||
        document.activeElement === document.body)
    )
      previous.focus({ preventScroll: true });
  };
}

function Plate({
  phase,
  skipWithReducedMotion,
}: {
  phase: LoadingPhase;
  skipWithReducedMotion: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const shape = useId();
  const complete = usePresenceData() === true;
  // After an error the page is usable at once: a retry pressed while the veil
  // still fades must find its focus target reachable.
  const holding = useIsPresent() || complete;
  const lastRelease = useRef<(() => void) | undefined>(undefined);
  const reduced = useReducedPreference();
  const [fill, status] = loadingPhases[complete ? "ready" : phase];
  const [top, bottom] = loboMarkVerticalBounds;
  const cutoff = fill === 1 ? 0 : ((bottom - (bottom - top) * fill) * 100) / 96;

  useLayoutEffect(() => {
    const overlay = root.current;
    if (!overlay) return;
    if (!holding) {
      // The cleanup has already released the page, but React then gives the
      // focus back to this veil because it is still in the document.
      lastRelease.current?.();
      lastRelease.current = undefined;
      return;
    }
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    if (!skipWithReducedMotion)
      return (lastRelease.current = isolatePage(overlay));

    let release: (() => void) | undefined;
    function sync() {
      if (preference.matches) {
        release?.();
        release = undefined;
      } else if (overlay && !release) {
        lastRelease.current = release = isolatePage(overlay);
      }
    }
    sync();
    preference.addEventListener("change", sync);
    return () => {
      preference.removeEventListener("change", sync);
      release?.();
    };
  }, [skipWithReducedMotion, holding]);

  return (
    <m.div
      ref={root}
      className={
        skipWithReducedMotion
          ? `${styles.loader} ${styles.skipWithReducedMotion}`
          : styles.loader
      }
      data-architectural-loader=""
      data-phase={complete ? "ready" : phase}
      role="region"
      aria-label="Caricamento Rainaldi"
      tabIndex={-1}
      initial={false}
      exit={{ opacity: 0 }}
      transition={{
        duration: reduced ? 0 : complete ? 0.62 : 0.18,
        ease: [0.25, 0.5, 0.3, 1],
      }}
    >
      <div className={styles.content}>
        <div className={styles.mark} aria-hidden="true">
          <svg viewBox="0 0 62 96" className={styles.outline} focusable="false">
            <defs>
              <path id={shape} d={loboMarkPath} fillRule="evenodd" />
            </defs>
            <use href={"#" + shape} />
          </svg>
          <m.svg
            viewBox="0 0 62 96"
            className={styles.fill}
            focusable="false"
            initial={false}
            animate={{ clipPath: `inset(${cutoff}% 0 0)` }}
            transition={{ duration: reduced ? 0 : 0.17, ease: "easeOut" }}
          >
            <use href={"#" + shape} />
          </m.svg>
        </div>
        <div className={styles.caption}>
          <div className={styles.measure} aria-hidden="true">
            <m.span
              initial={false}
              animate={{ scaleX: fill }}
              transition={{ duration: reduced ? 0 : 0.17, ease: "easeOut" }}
            />
          </div>
          <p role="status">{status}</p>
        </div>
      </div>
    </m.div>
  );
}

export function ArchitecturalLoader({
  phase,
  visible,
  skipWithReducedMotion = false,
}: {
  phase: LoadingPhase;
  visible: boolean;
  skipWithReducedMotion?: boolean;
}) {
  return (
    <AnimatePresence initial={false} custom={phase === "ready"}>
      {visible && (
        <Plate
          phase={phase}
          skipWithReducedMotion={skipWithReducedMotion}
          key="loading"
        />
      )}
    </AnimatePresence>
  );
}
