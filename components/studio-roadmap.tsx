"use client";

import {
  type MotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "motion/react";
import {
  g as MotionG,
  path as MotionPath,
  span as MotionSpan,
} from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { useReducedPreference } from "./motion/settings";
import styles from "./studio-roadmap.module.css";

/** Scroll share at which each phase starts; the last one ends at 0.9. */
const starts = [0, 1 / 3, 2 / 3];

/** Method film (illustrative, VidoGrid): paper sketch → 3D model on screen
 * → construction site → finished building. Served by the local preview; when
 * it is missing the scene falls back to the self-drawing elevation. */
const filmBase = "/__studio/metodo/";
/** Share of the scroll that plays the film; the rest holds its last frame. */
const filmEnd = 0.92;
/** Film share at which Analisi, Progetto and Realizzazione take over. */
const filmStarts = [0, 0.13, 0.36];
const phaseLength = 0.3;

/** A line of the drawing that draws itself over its slice of the scroll. */
function Line({
  d,
  progress,
  from,
  to,
  className,
}: {
  d: string;
  progress: MotionValue<number>;
  from: number;
  to: number;
  className?: string;
}) {
  const pathLength = useTransform(progress, [from, to], [0, 1]);
  const opacity = useTransform(progress, [from, from + 0.01], [0, 1]);
  return (
    <MotionPath d={d} className={className} style={{ pathLength, opacity }} />
  );
}

/** Phase `phase` of the drawing: its lines draw in sequence. */
function Phase({
  phase,
  lines,
  progress,
  className,
}: {
  phase: number;
  lines: string[];
  progress: MotionValue<number>;
  className: string;
}) {
  const start = starts[phase] + 0.02;
  const slot = phaseLength / (lines.length + 2);
  return (
    <g className={className}>
      {lines.map((d, i) => (
        <Line
          key={d}
          d={d}
          progress={progress}
          from={start + i * slot}
          to={start + (i + 3) * slot}
        />
      ))}
    </g>
  );
}

// Elevation of a small residential building, 400 × 320.
const ground = "M20 282 H380";
const survey = [
  ground,
  "M60 296 H340 M60 290 V302 M340 290 V302", // site width
  "M356 282 V92 M350 282 H362 M350 92 H362", // height envelope
  "M92 276 l8 6 l-8 6 M308 276 l8 6 l-8 6", // survey markers
  "M60 92 H340", // height limit
  "M200 40 V70 M188 55 H212", // benchmark
];
const frame = [
  "M80 282 V300 H320 V282", // foundation
  "M90 282 V100 M160 282 V100 M240 282 V100 M310 282 V100", // columns
  "M84 236 H316", // first slab
  "M84 190 H316",
  "M84 145 H316",
  "M84 100 H316", // roof slab
];
const facade = [
  "M90 282 V100 H310 V282 Z", // envelope
  "M108 120 h30 v32 h-30 Z M178 120 h44 v32 h-44 Z M262 120 h30 v32 h-30 Z",
  "M108 165 h30 v32 h-30 Z M178 165 h44 v32 h-44 Z M262 165 h30 v32 h-30 Z",
  "M108 210 h30 v32 h-30 Z M178 210 h44 v32 h-44 Z M262 210 h30 v32 h-30 Z",
  "M170 200 h60 v6 h-60 Z M170 155 h60 v6 h-60 Z", // loggias
  "M180 282 V252 h40 v30", // entrance
  "M84 94 H316 M150 94 V82 H250 V94", // parapet and roof volume
  "M350 282 V246 M350 250 c-16 0 -22 -14 -14 -24 c-4 -14 12 -22 22 -14 c10 -8 26 0 20 14 c8 10 0 24 -14 24 Z", // tree
];

export function StudioRoadmap({
  steps,
}: {
  steps: readonly (readonly [string, string])[];
}) {
  const scene = useRef<HTMLDivElement>(null);
  const reduced = useReducedPreference();
  const [reached, setReached] = useState(0);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const film = !reduced && !failed;
  const { scrollYProgress } = useScroll({
    target: scene,
    offset: ["start 0.2", "end end"],
  });
  const rail = useTransform(scrollYProgress, [0, 0.9], [0, 1]);
  const facadeFill = useTransform(scrollYProgress, [0.8, 0.92], [0, 1]);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (film) {
      const f = Math.min(1, p / filmEnd);
      setReached(filmStarts.filter((start) => f >= start + 0.01).length);
    } else setReached(starts.filter((start) => p >= start + 0.02).length);
  });

  // The film follows the scroll with an exponential glide, like the hero:
  // it settles on the exact frame in both directions.
  useEffect(() => {
    if (!film) return;
    const media = video.current;
    if (!media) return;
    let frame = 0;
    let shown = -1;
    let before = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      if (media.duration) {
        const f = Math.min(1, scrollYProgress.get() / filmEnd);
        const target = f * (media.duration - 0.05);
        const current = shown < 0 ? target : shown;
        const gap = target - current;
        const next =
          Math.abs(gap) < 1 / 30
            ? target
            : current + gap * (1 - Math.exp(-dt / 0.14));
        shown = next;
        if (!media.seeking && Math.abs(next - media.currentTime) > 1 / 60)
          media.currentTime = next;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [film, scrollYProgress]);
  const shown = reduced ? steps.length : reached;
  const current = Math.max(0, shown - 1);

  return (
    <div
      ref={scene}
      className={styles.scene}
      data-reduced={reduced}
      data-film={film || undefined}
      data-roadmap-scene
    >
      <div className={styles.stage}>
        {film ? (
          <figure className={styles.film} aria-hidden="true">
            <div className={styles.screen} data-ready={ready || undefined}>
              <video
                ref={video}
                muted
                playsInline
                preload="auto"
                poster={filmBase + "metodo-poster.webp"}
                tabIndex={-1}
                onLoadedData={() => setReady(true)}
                onError={(event) => {
                  // A <source> skipped by its media query also reports
                  // "error"; fall back only when nothing can play.
                  const media = event.currentTarget;
                  setTimeout(() => {
                    if (
                      media.error ||
                      media.networkState === HTMLMediaElement.NETWORK_NO_SOURCE
                    )
                      setFailed(true);
                  });
                }}
              >
                <source
                  src={filmBase + "metodo-mobile.mp4"}
                  type="video/mp4"
                  media="(max-width: 800px)"
                />
                <source src={filmBase + "metodo.mp4"} type="video/mp4" />
              </video>
            </div>
            <figcaption className={styles.phaseLabel}>
              <span>
                {String(current + 1).padStart(2, "0")} · {steps[current]?.[0]}
              </span>
              <span>Ricostruzione illustrativa</span>
            </figcaption>
          </figure>
        ) : (
          <figure className={styles.drawing} aria-hidden="true">
            <svg viewBox="0 0 400 320" fill="none">
              <MotionG
                className={styles.fill}
                style={reduced ? undefined : { opacity: facadeFill }}
              >
                <path d="M90 282 V100 H310 V282 Z" />
              </MotionG>
              {reduced ? (
                <>
                  <g className={styles.survey}>
                    {survey.map((d) => (
                      <path key={d} d={d} />
                    ))}
                  </g>
                  <g className={styles.frame}>
                    {frame.map((d) => (
                      <path key={d} d={d} />
                    ))}
                  </g>
                  <g className={styles.facade}>
                    {facade.map((d) => (
                      <path key={d} d={d} />
                    ))}
                  </g>
                </>
              ) : (
                <>
                  <Phase
                    phase={0}
                    lines={survey}
                    progress={scrollYProgress}
                    className={styles.survey}
                  />
                  <Phase
                    phase={1}
                    lines={frame}
                    progress={scrollYProgress}
                    className={styles.frame}
                  />
                  <Phase
                    phase={2}
                    lines={facade}
                    progress={scrollYProgress}
                    className={styles.facade}
                  />
                </>
              )}
            </svg>
            <figcaption className={styles.phaseLabel}>
              {String(current + 1).padStart(2, "0")} · {steps[current]?.[0]}
            </figcaption>
          </figure>
        )}

        <div className={styles.path}>
          <span className={styles.rail} aria-hidden="true">
            <MotionSpan
              style={reduced ? undefined : { scaleY: rail }}
              data-full={reduced || undefined}
            />
          </span>
          <ol
            className={styles.roadmap}
            data-reduced={reduced}
            aria-label="Fasi del metodo"
          >
            {steps.map(([title, text], index) => (
              <li
                key={title}
                className={styles.step}
                data-reached={reduced || index < reached}
                data-current={!reduced && index === current}
              >
                <span className={styles.marker} aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className={styles.copy}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
