import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  availableExperiences,
  experienceUrl,
} from "@/components/explorer/catalog";
import {
  exteriorBuildings,
  readingLabels,
} from "@/components/explorer/manifest";
import { ProjectLinks } from "@/components/explorer/three-d-band";
import styles from "@/components/explorer/explorer.module.css";
import { pageMetadata } from "@/content/metadata";

export const metadata = {
  ...pageMetadata(
    "/esplora",
    "Esplora in 3D",
    "Modelli architettonici navigabili di LoboStudio.",
  ),
  robots: { index: false, follow: false },
};

export default function ExplorePage() {
  const projects = availableExperiences();
  if (!projects.length) notFound();

  return (
    <div className={"frame " + styles.page}>
      <header>
        <nav className={styles.trail} aria-label="Percorso">
          <Link className="underlined" href="/">
            Home
          </Link>
          <Link className="underlined" href="/progetti">
            Archivio progetti
          </Link>
        </nav>
        <h1>Esplora in 3D</h1>
        <p>
          Modelli architettonici dello studio da osservare in vista realistica e
          come modello di progetto, con i piani separati.
        </p>
      </header>
      {projects.map((project, index) => {
        const { poster } = exteriorBuildings(project)[0].exterior;
        return (
          <article key={project.projectId} className={styles.card}>
            <Image
              src={poster.src}
              alt={poster.alt}
              width={1440}
              height={820}
              unoptimized
              loading={index === 0 ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : undefined}
            />
            <div>
              <h2>{project.metadata.title}</h2>
              <p>{project.metadata.exteriorDescription}</p>
              <p className={styles.readings}>
                {project.readings.map((r) => readingLabels[r]).join(" · ")}
              </p>
              <ProjectLinks project={project} url={experienceUrl(project)} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
