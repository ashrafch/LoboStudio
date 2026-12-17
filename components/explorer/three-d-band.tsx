import Image from "next/image";
import Link from "next/link";
import { experienceUrl } from "./catalog";
import {
  exteriorBuildings,
  readingLabels,
  type ExplorerProject,
} from "./manifest";
import styles from "./explorer.module.css";

/** Entry points to every model in the Explorer: realistic view, design view
 * and, when available, the construction film. Used by the archive. */
export function ThreeDBand({
  projects,
}: {
  projects: readonly ExplorerProject[];
}) {
  if (!projects.length) return null;
  return (
    <section className={styles.band} aria-labelledby="progetti-3d">
      <header>
        <h2 id="progetti-3d">Progetti in 3D</h2>
        <p>
          Modelli dello studio da osservare in vista realistica o come modello
          di progetto, con i piani separati.
        </p>
        <Link className="underlined" href="/esplora">
          Tutti i modelli ↗
        </Link>
      </header>
      <ul>
        {projects.map((project) => {
          const { poster } = exteriorBuildings(project)[0].exterior;
          const url = experienceUrl(project);
          return (
            <li key={project.projectId}>
              <Image
                src={poster.src}
                alt={poster.alt}
                width={720}
                height={410}
                unoptimized
                loading="lazy"
              />
              <h3>{project.metadata.title}</h3>
              <p className={styles.readings}>
                {project.readings.map((r) => readingLabels[r]).join(" · ")}
              </p>
              <ProjectLinks project={project} url={url} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ProjectLinks({
  project,
  url,
}: {
  project: ExplorerProject;
  url: string;
}) {
  return (
    <div className={styles.links}>
      <Link className="underlined" href={url}>
        Esplora {project.metadata.title} ↗
      </Link>
      {project.readings.includes("design") && (
        <Link className="underlined" href={url + "?vista=progetto"}>
          Vista di progetto ↗
        </Link>
      )}
      {project.film && (
        <Link className="underlined" href={project.film.href}>
          {project.film.label} ↗
        </Link>
      )}
    </div>
  );
}
