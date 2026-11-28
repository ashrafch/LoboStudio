import Link from "next/link";
import type { ReactNode } from "react";
import { useTransform, type MotionValue } from "motion/react";
import * as m from "motion/react-m";
import { phases } from "./hero-timeline";
import styles from "./immersive.module.css";

function Editorial({
  progress,
  interval,
  opening,
  active,
  children,
}: {
  progress: MotionValue<number>;
  interval: readonly [number, number];
  opening?: boolean;
  active: boolean;
  children: ReactNode;
}) {
  const [start, end] = interval;
  const stops = [start - 0.018, start + 0.012, end - 0.018, end + 0.012];
  const opacity = useTransform(progress, stops, [0, 1, 1, 0]);
  const y = useTransform(progress, stops, [15, 0, 0, -10]);
  return (
    <m.div
      className={opening ? styles.brand : styles.chapter}
      style={{ opacity, y }}
      aria-hidden={opening || active ? undefined : true}
    >
      {children}
    </m.div>
  );
}

export function ImmersiveComposition({
  progress,
  chapter,
  still,
  subtitle,
  intro,
  cta,
  scene,
}: {
  progress: MotionValue<number>;
  chapter: number;
  still: boolean;
  subtitle: string;
  intro: string;
  cta: string;
  scene: ReactNode;
}) {
  return (
    <div className={styles.sticky + (still ? " " + styles.static : "")}>
      <figure
        className={styles.canvas}
        aria-label="Modello architettonico Rainaldi"
      >
        {scene}
      </figure>
      <div className={styles.veil} aria-hidden="true" />
      <div className={styles.editorial}>
        <Editorial
          progress={progress}
          interval={[-0.05, phases[0].at]}
          opening
          active={chapter === 0}
        >
          <p className={styles.kicker}>Rainaldi · Bologna</p>
          <h1>
            <span>Lobo</span> <span>Studio</span>
          </h1>
          <p className={styles.subtitle}>{subtitle}</p>
          <p className={styles.caption}>{intro}</p>
        </Editorial>
        {phases.map((phase, i) => (
          <Editorial
            key={phase.at}
            progress={progress}
            interval={[phase.at, phases[i + 1]?.at ?? 1.05]}
            active={chapter === i + 1}
          >
            <p aria-hidden="true" className={styles.index}>
              {String(i + 1).padStart(2, "0")}
            </p>
            <h2>{phase.title}</h2>
            <p className={styles.caption}>{phase.text}</p>
          </Editorial>
        ))}
      </div>
      <div className={styles.rail}>
        <Link href="/progetti">
          {cta} <span aria-hidden="true">↗</span>
        </Link>
        <div className={styles.bar} aria-hidden="true">
          <m.div style={{ scaleX: progress }} />
        </div>
        <a href="#home-in-evidenza">
          Progetti in evidenza <span aria-hidden="true">↓</span>
        </a>
      </div>
    </div>
  );
}
