"use client";

import { ArrowUpRight, Maximize2 } from "lucide-react";
import Link from "next/link";
import {
  type MotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "motion/react";
import { div as MotionDiv, span as MotionSpan } from "motion/react-m";
import { useRef, useState } from "react";
import { ProjectImage } from "./project-image";
import { showcaseTitle } from "@/content/projects/showcase";
import dynamic from "next/dynamic";

import { useReducedPreference } from "./motion/settings";
import styles from "./architectural-showcase.module.css";

const ProjectPhotoPreview = dynamic(() =>
  import("./project-photo-preview").then(
    (module) => module.ProjectPhotoPreview,
  ),
);

export type ShowcaseProject = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  photos: [{ src: string; alt: string }, ...{ src: string; alt: string }[]];
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
/** Half-width of the scroll window, in chapters, over which a photo wipes in. */
const wipe = 0.24;

/** How far photo `index` has been revealed at `local` (0…n, in chapters). */
function revealOf(local: number, index: number) {
  if (index === 0) return 1;
  return smooth((local - index + wipe) / (2 * wipe));
}

/** One photo of the sticky stage. The scroll position alone decides its
 * reveal, scale and lift, so the sequence is continuous and reversible. */
function ShowcaseFrame({
  project,
  index,
  count,
  progress,
  active,
}: {
  project: ShowcaseProject;
  index: number;
  count: number;
  progress: MotionValue<number>;
  active: boolean;
}) {
  const local = useTransform(progress, (p) => p * count);
  const clipPath = useTransform(local, (l) => {
    const shown = revealOf(l, index);
    return `inset(${((1 - shown) * 100).toFixed(2)}% 0% 0% 0%)`;
  });
  const transform = useTransform(local, (l) => {
    const shown = revealOf(l, index);
    const covered = index < count - 1 ? revealOf(l, index + 1) : 0;
    const scale = 1 + 0.08 * (1 - shown) - 0.035 * covered;
    const lift = 6 * (1 - shown) - 5 * covered;
    return `translate3d(0, ${lift.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
  });
  const filter = useTransform(local, (l) => {
    const covered = index < count - 1 ? revealOf(l, index + 1) : 0;
    return `brightness(${(1 - 0.28 * covered).toFixed(3)})`;
  });
  return (
    <MotionDiv
      className={styles.frame}
      style={{ clipPath, zIndex: index }}
      data-active={active}
    >
      <MotionDiv className={styles.photo} style={{ transform, filter }}>
        <ProjectImage
          src={project.photos[0].src}
          alt=""
          sizes="(max-width: 1440px) 61vw, 880px"
        />
      </MotionDiv>
    </MotionDiv>
  );
}

/** Scroll-linked entrance of a chapter's text. */
function ChapterCopy({
  children,
  reduced,
}: {
  children: React.ReactNode;
  reduced: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.95", "start 0.5"],
  });
  const opacity = useTransform(scrollYProgress, [0, 1], [0.18, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [56, 0]);
  return (
    <MotionDiv
      ref={ref}
      className={styles.copy}
      style={reduced ? undefined : { opacity, y }}
    >
      {children}
    </MotionDiv>
  );
}

export function ArchitecturalShowcase({
  projects,
}: {
  projects: ShowcaseProject[];
}) {
  const chapters = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const [preview, setPreview] = useState<ShowcaseProject>();
  const reduced = useReducedPreference();
  const { scrollYProgress } = useScroll({
    target: chapters,
    offset: ["start 0.56", "end 0.56"],
  });
  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    setActive(
      Math.min(projects.length - 1, Math.floor(progress * projects.length)),
    );
  });
  const counterFill = useTransform(scrollYProgress, (p) => `scaleY(${p})`);
  if (!projects[active]) return null;

  return (
    <section
      className={styles.section}
      aria-labelledby="progetti-in-fotografia"
    >
      <header className={styles.heading}>
        <h2 id="progetti-in-fotografia">{showcaseTitle}</h2>
        <Link className="underlined" href="/progetti">
          Esplora il portfolio
        </Link>
      </header>
      <div className={styles.sequence}>
        <div className={styles.stage} aria-hidden="true">
          {projects.map((project, index) => (
            <ShowcaseFrame
              key={project.slug}
              project={project}
              index={index}
              count={projects.length}
              progress={scrollYProgress}
              active={index === active}
            />
          ))}
          <div className={styles.counter}>
            <span>
              {String(active + 1).padStart(2, "0")} /{" "}
              {String(projects.length).padStart(2, "0")}
            </span>
            <span className={styles.counterTrack}>
              <MotionSpan style={{ transform: counterFill }} />
            </span>
          </div>
        </div>
        <ol ref={chapters} className={styles.chapters}>
          {projects.map((project, index) => (
            <li
              key={project.slug}
              className={styles.chapter}
              data-active={index === active}
            >
              <div className={styles.inlinePhoto}>
                <ProjectImage
                  src={project.photos[0].src}
                  alt={project.photos[0].alt}
                  sizes="90vw"
                />
              </div>
              <ChapterCopy reduced={reduced}>
                <p className={styles.category}>{project.category}</p>
                <h3>{project.title}</h3>
                <p>{project.summary}</p>
                <span className={styles.photoDescription}>
                  {project.photos[0].alt}
                </span>
                <div className={styles.actions}>
                  <button
                    className={styles.link}
                    type="button"
                    aria-label={"Anteprima foto · " + project.title}
                    onClick={() => setPreview(project)}
                  >
                    Anteprima foto <Maximize2 size={16} aria-hidden="true" />
                  </button>
                  <Link
                    className={styles.link}
                    href={"/progetti/" + project.slug}
                    aria-label={"Scheda progetto · " + project.title}
                  >
                    Scheda progetto{" "}
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </Link>
                </div>
              </ChapterCopy>
            </li>
          ))}
        </ol>
      </div>
      {preview && (
        <ProjectPhotoPreview
          title={preview.title}
          href={"/progetti/" + preview.slug}
          photos={preview.photos}
          close={() => setPreview(undefined)}
        />
      )}
    </section>
  );
}
