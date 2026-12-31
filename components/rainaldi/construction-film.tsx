"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useReducedPreference } from "../motion/settings";
import { FacadeFloors } from "./facade-floors";
import { useSequenceProgress } from "./use-sequence-progress";
import styles from "./construction-film.module.css";

/** Scroll-scrubbed construction film for the Home hero.
 * One reversible coordinate: the same scroll position always shows the same
 * video frame and the same caption. The media are an illustrative
 * reconstruction (Blender keyframes from the studio model + generated passes),
 * not documentation of the real building site. */
export const filmBase = "/__rainaldi/film/";

export const filmChapters = [
  {
    at: 0.09,
    title: "Scavo, ferro e getti",
    text: "Il lotto si apre: scavo, magrone, la maglia di ferro e il primo getto di calcestruzzo.",
  },
  {
    at: 0.235,
    title: "La struttura",
    text: "Pilastri e solai salgono piano dopo piano, tra ponteggi e gru.",
  },
  {
    at: 0.4,
    title: "Involucro e logge",
    text: "Le facciate chiudono il volume e disegnano le logge.",
  },
  {
    at: 0.6,
    title: "Il cantiere si ritira",
    text: "Cadono i ponteggi, la gru lascia il lotto, arrivano prato e siepi.",
  },
  {
    at: 0.765,
    title: "Il palazzo nel quartiere",
    text: "Rainaldi completato, tra strade, alberi e case vicine.",
  },
  {
    at: 0.88,
    title: "La vita in strada",
    text: "Chi corre, chi passeggia con i bambini, chi torna a casa in bicicletta.",
  },
] as const;

const span = 0.12;
/** Share of the scroll that plays the film; the rest holds the HD facade,
 * where the storeys can be opened. */
const filmEnd = 0.78;
const facadeIn = 0.03;

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function chapterOpacity(p: number, at: number) {
  const d = Math.abs(p - (at + span / 2));
  return Math.max(0, Math.min(1, (span / 2 + 0.03 - d) / 0.05));
}

export function ConstructionFilm({
  title,
  subtitle,
  intro,
  cta,
  explore,
}: {
  title: string;
  subtitle: string;
  intro: string;
  cta: string;
  /** Address of the 3D model, when it can be visited. */
  explore?: string;
}) {
  const host = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduced = useReducedPreference();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [held, setHeld] = useState(false);
  const { progress } = useSequenceProgress(host, true, false);
  const captions = useRef<(HTMLDivElement | null)[]>([]);
  const opening = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLSpanElement>(null);
  const facade = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (reduced) return;
    const media = video.current;
    let frame = 0;
    let shown = -1;
    let before = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      const scroll = progress.get();
      // The film plays over the first part of the scroll, then crossfades
      // into the HD still of the same view and holds it until the page goes on.
      const p = Math.min(1, scroll / filmEnd);
      const hold = smooth((scroll - filmEnd + facadeIn) / facadeIn);
      if (facade.current) facade.current.style.opacity = String(hold);
      setHeld(hold === 1);
      if (opening.current) {
        const o = Math.max(0, Math.min(1, (0.085 - p) / 0.05));
        opening.current.style.opacity = String(o);
        opening.current.style.visibility = o > 0 ? "visible" : "hidden";
      }
      captions.current.forEach((node, i) => {
        if (!node) return;
        const o = chapterOpacity(p, filmChapters[i].at) * (1 - hold);
        node.style.opacity = String(o);
        node.style.visibility = o > 0 ? "visible" : "hidden";
      });
      if (rail.current) rail.current.style.transform = `scaleX(${scroll})`;
      if (media && media.duration) {
        const target = p * (media.duration - 0.05);
        // Exponential follow in seconds, independent of frame rate: the film
        // glides after the scroll and settles on the exact frame, in both
        // directions. A new seek waits until the previous one has painted.
        const current = shown < 0 ? target : shown;
        const gap = target - current;
        const next =
          Math.abs(gap) < 1 / 30
            ? target
            : current + gap * (1 - Math.exp(-dt / 0.14));
        shown = next;
        if (!media.seeking && Math.abs(next - media.currentTime) > 1 / 60) {
          media.currentTime = next;
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [progress, reduced]);

  const still = reduced || failed;

  return (
    <section
      ref={host}
      className={styles.film}
      data-still={still || undefined}
      aria-labelledby="film-title"
    >
      <div className={styles.stage}>
        <div className={styles.media}>
          {!still && (
            <video
              ref={video}
              muted
              playsInline
              preload="auto"
              poster={filmBase + "poster-start.webp"}
              aria-hidden="true"
              tabIndex={-1}
              data-ready={ready || undefined}
              onLoadedData={() => setReady(true)}
              onError={(event) => {
                // A <source> skipped by its media query also reports "error";
                // fail only when the element has no usable source left.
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
                src={filmBase + "costruzione-mobile-av1.mp4"}
                type={'video/mp4; codecs="av01.0.08M.08"'}
                media="(max-width: 800px)"
              />
              <source
                src={filmBase + "costruzione-mobile.mp4"}
                type="video/mp4"
                media="(max-width: 800px)"
              />
              <source
                src={filmBase + "costruzione-av1.mp4"}
                type={'video/mp4; codecs="av01.0.08M.08"'}
              />
              <source src={filmBase + "costruzione.mp4"} type="video/mp4" />
            </video>
          )}
          <picture>
            <source
              srcSet={filmBase + "facade-mobile.webp"}
              media="(max-width: 800px)"
            />
            <img
              ref={facade}
              className={styles.facade}
              data-still={still || undefined}
              src={filmBase + "facade.webp"}
              alt={
                still
                  ? "Il palazzo Rainaldi completato nel quartiere residenziale, con persone in strada, in una ricostruzione illustrativa"
                  : ""
              }
              aria-hidden={still ? undefined : true}
              decoding="async"
            />
          </picture>
          <div className={styles.shade} />
        </div>

        <div ref={opening} className={styles.opening}>
          <p className={styles.brand}>
            LOBO <em>studio</em>
          </p>
          <h1 id="film-title">{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
          <p className={styles.intro}>{intro}</p>
          <div className={styles.links}>
            <Link className="underlined" href="/progetti">
              {cta} →
            </Link>
            <Link className="underlined" href="#home-in-evidenza">
              Progetti in evidenza ↓
            </Link>
          </div>
        </div>

        {!still &&
          filmChapters.map((chapter, i) => (
            <div
              key={chapter.title}
              ref={(node) => {
                captions.current[i] = node;
              }}
              className={styles.caption}
              data-side={i % 2 ? "right" : "left"}
              aria-hidden="true"
            >
              <span>
                {String(i + 1).padStart(2, "0")} / {filmChapters.length}
              </span>
              <h2>{chapter.title}</h2>
              <p>{chapter.text}</p>
            </div>
          ))}

        <div className={styles.footer}>
          <p>
            Rainaldi · ricostruzione illustrativa del cantiere e del contesto
          </p>
          {!still && (
            <span className={styles.rail} aria-hidden="true">
              <span ref={rail} />
            </span>
          )}
        </div>
        {explore && <FacadeFloors active={still || held} href={explore} />}
      </div>

      {/* The chapter text stays available to assistive tech and without motion. */}
      <ol className={still ? styles.list : styles.hidden}>
        {filmChapters.map((chapter) => (
          <li key={chapter.title}>
            <strong>{chapter.title}.</strong> {chapter.text}
          </li>
        ))}
      </ol>
    </section>
  );
}
