import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./editorial.module.css";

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

export function EditorialComposition({
  chapter,
  still,
  subtitle,
  intro,
  cta,
  scene,
}: {
  chapter: number;
  still: boolean;
  subtitle: string;
  intro: string;
  cta: string;
  scene: ReactNode;
}) {
  const index = still ? 0 : chapter;
  const [title, description] = chapters[index];
  return (
    <>
      <div
        className={styles.board}
        data-chapter={index}
        data-still={still || undefined}
      >
        <div className={styles.folio}>
          <span>Rainaldi · Bologna</span>
          <span>{String(index + 1).padStart(2, "0")} / 05</span>
        </div>
        <h1 className={index === 0 ? styles.headline : "sr-only"}>
          Lobo Studio
        </h1>
        {index > 0 && (
          <h2 className={styles.headline} key={title}>
            {title}
          </h2>
        )}
        <figure
          className={styles.scene}
          aria-label="Modello architettonico Rainaldi"
        >
          {scene}
        </figure>
        <div className={styles.copy} key={index}>
          {index === 0 && <strong>{subtitle}</strong>}
          <p>{description || intro}</p>
        </div>
        <nav className={styles.links} aria-label="Esplora i progetti">
          <Link href="/progetti">{cta} ↗</Link>
          <a href="#home-in-evidenza">Progetti in evidenza ↓</a>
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
