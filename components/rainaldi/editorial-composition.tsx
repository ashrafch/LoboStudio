import Link from "next/link";
import type { ReactNode } from "react";
import { useTransform, type MotionValue } from "motion/react";
import * as m from "motion/react-m";
import styles from "./editorial.module.css";

export const editorialCuts = [0, 0.17, 0.38, 0.59, 0.82] as const;

const chapters = [
  ["", ""],
  [
    "La struttura",
    "Dal piano terra, i solai scandiscono la crescita dell’edificio.",
  ],
  ["Le logge", "Rientranze e vetrate danno profondità alla facciata."],
  ["Il prospetto", "Gli ultimi livelli disegnano il profilo della copertura."],
  ["Rainaldi", "Il volume completo, dal basamento al fotovoltaico."],
];

function ChapterCaption({
  index,
  active,
  progress,
  heading,
  children,
}: {
  index: number;
  active: boolean;
  progress: MotionValue<number>;
  heading: string;
  children: ReactNode;
}) {
  const start = editorialCuts[index];
  const end = editorialCuts[index + 1] ?? 1.07;
  const fade = 0.022;
  const opacity = useTransform(
    progress,
    [
      start - (index === 0 ? 2 * fade : 0),
      start + (index === 0 ? -fade : fade),
      end - fade,
      end,
    ],
    [0, 1, 1, 0],
  );
  return (
    <m.div
      className={styles.caption}
      aria-hidden={active ? undefined : true}
      style={{ opacity }}
    >
      {index === 0 ? <strong>{heading}</strong> : <h2>{heading}</h2>}
      <p>{children}</p>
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
  return (
    <>
      <div className={styles.board} data-still={still || undefined}>
        <div className={styles.folio}>
          <span>Rainaldi · Bologna</span>
          {!still && <span>{String(active + 1).padStart(2, "0")} / 05</span>}
        </div>
        <h1 className={styles.headline}>Lobo Studio</h1>
        <figure
          className={styles.scene}
          aria-label="Modello architettonico Rainaldi"
        >
          {scene}
        </figure>
        <div className={styles.copy}>
          {chapters.map(([heading, description], index) => (
            <ChapterCaption
              key={heading}
              index={index}
              active={index === active}
              progress={progress}
              heading={heading || subtitle}
            >
              {description || intro}
            </ChapterCaption>
          ))}
        </div>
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
          {chapters.slice(1).map(([label, text]) => (
            <li key={label}>
              <strong>{label}</strong> · {text}
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}
