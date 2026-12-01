"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValueEvent } from "motion/react";
import * as m from "motion/react-m";
import { useReducedPreference } from "../motion/settings";
import styles from "./home-hero.module.css";
import immersiveStyles from "./immersive.module.css";
import { EditorialComposition } from "./editorial-composition";
import editorialStyles from "./editorial.module.css";
import { ImmersiveComposition } from "./immersive";
import { editorialCuts, phases } from "./hero-timeline";
import { useSequenceProgress } from "./use-sequence-progress";
import { ArchitecturalLoader } from "./architectural-loader";
import { useRendererLoading } from "./use-renderer-loading";
import {
  editorialRevision,
  frameRevision,
  type EditorialFrameElement,
  type FrameMode,
  type FrameProbe,
} from "./frame-protocol";

const labels = [
  "Vista d’insieme",
  "I prospetti",
  "Le logge",
  "Lo spigolo",
  "La copertura",
];
const cinematicCuts = [0, 0.15, 0.35, 0.6, 0.85];
const immersiveCuts = [0, ...phases.map((phase) => phase.at)];
const assemblyCuts = [0, 0.13, 0.32, 0.54, 0.65];
const assemblyLabels = [
  "Il basamento",
  "I primi livelli",
  "Facciate e logge",
  "La copertura fotovoltaica",
  "Il volume completo",
];
const editorialProfiles = [
  ["(max-height: 440px)", "landscape"],
  [
    "(min-width: 601px) and (max-width: 1000px) and (orientation: portrait)",
    "tablet",
  ],
  ["(min-width: 1700px)", "wide"],
  ["(max-width: 800px)", "portrait"],
] as const;

export function RainaldiCinematicHero({
  mode,
  title,
  subtitle,
  intro,
  cta,
  probe,
}: {
  mode: FrameMode;
  probe?: FrameProbe;
  title: string;
  subtitle: string;
  intro: string;
  cta: string;
}) {
  const editorial = mode === "editorial";
  const revision = editorial ? editorialRevision : frameRevision;
  const immersive = mode === "immersive" || editorial;
  const construction = mode === "construction";
  const cuts = editorial
    ? editorialCuts
    : immersive
      ? immersiveCuts
      : construction
        ? assemblyCuts
        : cinematicCuts;
  const host = useRef<HTMLElement>(null),
    frame = useRef<HTMLIFrameElement>(null),
    listening = useRef(false);
  const reduced = useReducedPreference();
  const [seen, setSeen] = useState(false),
    [veilDismissed, setVeilDismissed] = useState(false),
    [chapter, setChapter] = useState(0);
  const visible = useRef(false),
    last = useRef(0),
    compact = useRef(false);
  const { progress: scrollYProgress, read } = useSequenceProgress(
    host,
    editorial,
    Boolean(probe),
  );
  const send = useCallback(
    (p: number) => {
      if (listening.current && visible.current && !document.hidden)
        frame.current?.contentWindow?.postMessage(
          {
            channel: "rainaldi",
            revision,
            mode,
            progress: p,
            compact: compact.current,
          },
          location.origin,
        );
    },
    [mode, revision],
  );
  const onListening = useCallback(() => {
    listening.current = true;
    compact.current = matchMedia(
      "(max-width:800px), (max-height:440px)",
    ).matches;
    send(read());
  }, [read, send]);
  const { connect, phase, ready, failed, retry } = useRendererLoading(
    mode,
    revision,
    onListening,
  );
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    send(p);
    let n = 0;
    while (n < cuts.length - 1 && p >= cuts[n + 1]) n++;
    if (n !== last.current) {
      last.current = n;
      setChapter(n);
    }
  });
  useEffect(() => {
    const q = matchMedia("(max-width:800px), (max-height:440px)");
    const sync = () => {
      compact.current = q.matches;
      send(read());
    };
    const observe = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting;
      if (e.isIntersecting) {
        setSeen(true);
        sync();
      } else if (editorial) setVeilDismissed(true);
    });
    if (host.current) {
      const rect = host.current.getBoundingClientRect();
      visible.current = rect.top < innerHeight && rect.bottom > 0;
      if (visible.current) setSeen(true);
      observe.observe(host.current);
    }
    q.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observe.disconnect();
      q.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [editorial, read, send]);
  const motionActive = seen && !reduced && !failed;
  const attach = useCallback(
    (el: EditorialFrameElement | null) => {
      frame.current = el;
      listening.current = false;
      if (el && editorial) el.readRainaldiProgress = read;
      connect(el);
    },
    [connect, editorial, read],
  );
  const posterRoot = "/__rainaldi/v5";
  const editorialPoster = "/__rainaldi/v6/environment/complete";
  const scene = (
    <>
      {editorial && (!ready || !motionActive) && (
        <picture>
          {editorialProfiles.map(([media, profile]) => (
            <source
              key={profile}
              media={media}
              srcSet={`${editorialPoster}-${profile}.webp`}
            />
          ))}
          <m.img
            src={editorialPoster + ".webp"}
            alt="Vista prospettica del palazzo Rainaldi"
          />
        </picture>
      )}
      {!editorial && (
        <picture>
          {immersive && !failed && (
            <source
              media="(max-height: 440px) and (prefers-reduced-motion: no-preference) and (scripting: enabled)"
              srcSet={posterRoot + "/start-landscape.webp"}
            />
          )}
          {(construction || immersive) && !failed && (
            <>
              <source
                media="(max-width: 800px) and (min-height: 441px) and (prefers-reduced-motion: no-preference) and (scripting: enabled)"
                srcSet={
                  immersive
                    ? posterRoot + "/start-portrait.webp"
                    : "/__rainaldi/start-portrait.webp"
                }
              />
              <source
                media="(prefers-reduced-motion: no-preference) and (scripting: enabled)"
                srcSet={
                  immersive
                    ? posterRoot + "/start.webp"
                    : "/__rainaldi/start.webp"
                }
              />
            </>
          )}
          {immersive && (
            <>
              <source
                media="(max-height: 440px)"
                srcSet={posterRoot + "/complete-landscape.webp"}
              />
              <source
                media="(max-width: 800px)"
                srcSet={posterRoot + "/complete-portrait.webp"}
              />
            </>
          )}
          <m.img
            src={
              immersive
                ? posterRoot + "/complete.webp"
                : "/__rainaldi/poster.webp"
            }
            alt="Vista prospettica del palazzo Rainaldi"
            fetchPriority="high"
            className={
              !immersive && ready && motionActive ? styles.hidden : undefined
            }
          />
        </picture>
      )}
      {motionActive && (
        <iframe
          key={`${mode}-${revision}-${probe ?? ""}`}
          ref={attach}
          src={`/__rainaldi/frame.html?mode=${mode}&rev=${revision}${probe ? "&probe=" + probe : ""}`}
          title="Modello tridimensionale Rainaldi"
          tabIndex={-1}
          aria-hidden="true"
          style={{ opacity: ready ? 1 : 0 }}
        />
      )}
    </>
  );
  return (
    <section
      ref={host}
      className={
        editorial
          ? editorialStyles.sequence
          : immersive
            ? immersiveStyles.sequence
            : styles.sequence
      }
      data-failed={failed || undefined}
      data-mode={mode}
      aria-label="Rainaldi"
      data-rainaldi={reduced || failed ? "static" : ready ? "ready" : "loading"}
    >
      {editorial ? (
        <EditorialComposition
          chapter={chapter}
          progress={scrollYProgress}
          still={Boolean(reduced || failed)}
          subtitle={subtitle}
          intro={intro}
          cta={cta}
          scene={scene}
          recovery={
            failed && (
              <div className={editorialStyles.recovery}>
                <p role="status">
                  Vista statica. Il modello 3D non è disponibile.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    host.current
                      ?.querySelector<HTMLAnchorElement>("nav a")
                      ?.focus({ preventScroll: true });
                    setVeilDismissed(false);
                    retry();
                  }}
                >
                  Riprova il modello 3D
                </button>
              </div>
            )
          }
        />
      ) : immersive ? (
        <ImmersiveComposition
          progress={scrollYProgress}
          chapter={chapter}
          still={Boolean(failed)}
          subtitle={subtitle}
          intro={intro}
          cta={cta}
          scene={scene}
        />
      ) : (
        <div className={styles.sticky}>
          <div className={styles.layout}>
            <div className={styles.copy}>
              <p className="eyebrow">Bologna</p>
              <h1>{title}</h1>
              <p className={styles.subtitle}>{subtitle}</p>
              <p className={styles.intro}>{intro}</p>
              <Link className={styles.cta} href="/progetti">
                {cta} <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <figure className={styles.plate}>
              <div className={styles.stage}>{scene}</div>
              <figcaption>
                <strong>Rainaldi</strong>
                <m.span
                  key={reduced || failed ? 0 : chapter}
                  initial={false}
                  animate={{ opacity: reduced ? 1 : [0.45, 1] }}
                >
                  {reduced || failed
                    ? labels[0]
                    : (construction ? assemblyLabels : labels)[chapter]}
                </m.span>
              </figcaption>
            </figure>
          </div>
          <div className={styles.bottom}>
            <span className={styles.cue}>
              {construction ? "Scorri per costruire" : "Scorri per esplorare"}
            </span>
            <a href="#home-in-evidenza">Progetti in evidenza ↓</a>
            <div aria-hidden="true" className={styles.progress}>
              <m.div style={{ scaleX: scrollYProgress }} />
            </div>
          </div>
        </div>
      )}
      {editorial && (
        <ArchitecturalLoader
          phase={phase}
          visible={!veilDismissed && !ready && !failed}
          skipWithReducedMotion
        />
      )}
    </section>
  );
}
