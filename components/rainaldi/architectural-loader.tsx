"use client";

import { useId } from "react";
import { AnimatePresence, usePresenceData } from "motion/react";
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

function Plate({ phase }: { phase: LoadingPhase }) {
  const shape = useId();
  const complete = usePresenceData() === true;
  const reduced = useReducedPreference();
  const [fill, status] = loadingPhases[complete ? "ready" : phase];
  const [top, bottom] = loboMarkVerticalBounds;
  const cutoff = fill === 1 ? 0 : ((bottom - (bottom - top) * fill) * 100) / 96;

  return (
    <m.div
      className={styles.loader}
      data-architectural-loader=""
      data-phase={complete ? "ready" : phase}
      initial={false}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.22, ease: "easeOut" }}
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
        <p role="status">{status}</p>
      </div>
    </m.div>
  );
}

export function ArchitecturalLoader({
  phase,
  visible,
}: {
  phase: LoadingPhase;
  visible: boolean;
}) {
  return (
    <AnimatePresence initial={false} custom={phase === "ready"}>
      {visible && <Plate phase={phase} key="loading" />}
    </AnimatePresence>
  );
}
