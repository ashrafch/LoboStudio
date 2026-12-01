import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { useTransform, type MotionValue } from "motion/react";
import * as m from "motion/react-m";
import styles from "./editorial.module.css";
import { editorialPlates } from "./hero-timeline";

function Chapter({
  index,
  active,
  progress,
  children,
}: {
  index: number;
  active: boolean;
  progress: MotionValue<number>;
  children?: ReactNode;
}) {
  const { title, description, enter, full, release, end } =
    editorialPlates[index];
  const first = index === 0,
    last = index === editorialPlates.length - 1;
  const keys = [first ? -0.01 : enter, full, release, last ? 1.01 : end];
  const opacity = useTransform(progress, keys, [
    first ? 1 : 0,
    1,
    1,
    last ? 1 : 0,
  ]);
  const y = useTransform(progress, keys, [first ? 0 : 7, 0, 0, last ? 0 : -5]);
  const localPercent = (p: number) => (100 * (p - enter)) / (end - enter);
  const timeline = {
    "--enter": enter * 100 + "%",
    "--end": end * 100 + "%",
    "--ink": `linear(${first ? 1 : 0}, 1 ${localPercent(full)}%, 1 ${localPercent(release)}%, ${last ? 1 : 0})`,
  } as CSSProperties;
  return (
    <m.div
      className={styles.chapter}
      data-plate={index}
      aria-hidden={first ? undefined : !active}
      style={{ ...timeline, opacity, y }}
    >
      {children ?? (
        <>
          <h2 className={styles.headline}>{title}</h2>
          <div className={styles.caption}>
            <p>{description}</p>
          </div>
        </>
      )}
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
  recovery,
}: {
  chapter: number;
  progress: MotionValue<number>;
  still: boolean;
  subtitle: string;
  intro: string;
  cta: string;
  scene: ReactNode;
  recovery?: ReactNode;
}) {
  const active = still ? 0 : chapter;
  const dusk = useTransform(progress, [0, 0.6, 0.82, 1], [0, 0.18, 0.36, 1]);
  return (
    <>
      <div className={styles.board} data-still={still || undefined}>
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
        <div className={styles.atmosphere} aria-hidden="true" />
        <div className={styles.folio}>
          <span>
            {active === 0
              ? "Studio di ingegneria · Bologna"
              : "Rainaldi · Contesto concettuale"}
          </span>
          {active > 0 && <span>{String(active).padStart(2, "0")} / 04</span>}
        </div>
        <Chapter index={0} active={active === 0} progress={progress}>
          <h1 className={styles.wordmark}>
            Lobo <i>Studio</i>
          </h1>
          <div className={styles.caption} aria-hidden={active !== 0}>
            <strong>{subtitle}</strong>
            <p>{intro}</p>
          </div>
        </Chapter>
        {editorialPlates.slice(1).map(({ title }, index) => (
          <Chapter
            key={title}
            index={index + 1}
            active={index + 1 === active}
            progress={progress}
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
      {recovery}
      <details className={styles.notes}>
        <summary>Le fasi del progetto</summary>
        <ol>
          {editorialPlates.slice(1).map(({ title, description }) => (
            <li key={title}>
              <strong>{title}</strong> · {description}
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}
