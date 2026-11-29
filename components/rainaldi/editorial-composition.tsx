import Link from "next/link";
import type { ReactNode } from "react";
import { useTransform, type MotionValue } from "motion/react";
import * as m from "motion/react-m";
import styles from "./editorial.module.css";

const chapterLandmarks = [0, 0.17, 0.38, 0.59, 0.82] as const;
const lead = 0.024;
const fade = 0.022;
// Change the folio at the invisible join between two printed titles.
export const editorialCuts = chapterLandmarks.map((p) => Math.max(0, p - lead));
const chapters = [
  ["Lobo Studio", ""],
  [
    "La struttura",
    "Dal piano terra, i solai scandiscono la crescita dell’edificio.",
  ],
  ["Le logge", "Rientranze e vetrate danno profondità alla facciata."],
  ["Il prospetto", "Gli ultimi livelli disegnano il profilo della copertura."],
  ["Rainaldi", "Il volume completo, dal basamento al fotovoltaico."],
];

function Chapter({
  index,
  active,
  progress,
  subtitle,
  intro,
}: {
  index: number;
  active: boolean;
  progress: MotionValue<number>;
  subtitle: string;
  intro: string;
}) {
  const [title, description] = chapters[index];
  const start = editorialCuts[index];
  const end = editorialCuts[index + 1] ?? 1.08;
  const keys = [start, start + fade, end - fade, end];
  const opacity = useTransform(progress, keys, [index ? 0 : 1, 1, 1, 0]);
  const y = useTransform(progress, keys, [index ? 12 : 0, 0, 0, -8]);
  return (
    <m.div
      className={styles.chapter}
      data-plate={index}
      aria-hidden={!active}
      style={{ opacity, y }}
    >
      {index === 0 ? (
        <span className={styles.headline} aria-hidden="true">
          Lobo <i>Studio</i>
        </span>
      ) : (
        <h2 className={styles.headline}>{title}</h2>
      )}
      <div className={styles.caption}>
        {index === 0 && <strong>{subtitle}</strong>}
        <p>{description || intro}</p>
      </div>
    </m.div>
  );
}

export function EditorialComposition({
  chapter,
  progress,
  still,
  subtitle,
  intro,
  cta,
  scene,
}: {
  chapter: number;
  progress: MotionValue<number>;
  still: boolean;
  subtitle: string;
  intro: string;
  cta: string;
  scene: ReactNode;
}) {
  const active = still ? 0 : chapter;
  const dusk = useTransform(progress, [0, 0.6, 0.82, 1], [0, 0.18, 0.36, 1]);
  return (
    <>
      <div className={styles.board} data-still={still || undefined}>
        <h1 className="sr-only">Lobo Studio</h1>
        <figure
          className={styles.scene}
          aria-label="Modello architettonico Rainaldi"
        >
          <m.div
            aria-hidden="true"
            className={styles.dusk}
            style={{ opacity: dusk }}
          />
          {scene}
        </figure>
        <div className={styles.folio}>
          <span>Rainaldi · Bologna</span>
          {!still && <span>{String(active + 1).padStart(2, "0")} / 05</span>}
        </div>
        {chapters.map(([title], index) => (
          <Chapter
            key={title}
            index={index}
            active={index === active}
            progress={progress}
            subtitle={subtitle}
            intro={intro}
          />
        ))}
        <nav className={styles.links} aria-label="Esplora i progetti">
          <Link href="/progetti">{cta} ↗</Link>
          <a href="#home-in-evidenza">Progetti in evidenza ↓</a>
          {!still && (
            <m.span
              aria-hidden="true"
              className={styles.progress}
              style={{ scaleX: progress }}
            />
          )}
        </nav>
      </div>
      <details className={styles.notes}>
        <summary>Le fasi del progetto</summary>
        <ol>
          {chapters.slice(1).map(([label, description]) => (
            <li key={label}>
              <strong>{label}</strong> · {description}
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}
