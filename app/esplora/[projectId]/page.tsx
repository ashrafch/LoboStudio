import Link from "next/link";
import { notFound } from "next/navigation";
import { BuildingViewer } from "@/components/explorer/building-viewer";
import { availableExperiences } from "@/components/explorer/catalog";
import { exteriorBuildings } from "@/components/explorer/manifest";
import styles from "@/components/explorer/explorer.module.css";
import { pageMetadata } from "@/content/metadata";

type Props = {
  params: Promise<{ projectId: string }>;
  searchParams?: Promise<{ vista?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { projectId } = await params;
  const project = availableExperiences().find(
    (item) => item.projectId === projectId,
  );
  return {
    ...pageMetadata(
      project ? "/esplora/" + project.projectId : "/esplora",
      project ? project.metadata.title + " in 3D" : "Esplora in 3D",
      project?.metadata.exteriorDescription ??
        "Modelli architettonici navigabili di LoboStudio.",
    ),
    robots: { index: false, follow: false },
  };
}

export default async function ExperiencePage({ params, searchParams }: Props) {
  const { projectId } = await params;
  const vista = (await searchParams)?.vista;
  const project = availableExperiences().find(
    (item) => item.projectId === projectId,
  );
  if (!project) notFound();

  return (
    <div className={"frame " + styles.page}>
      <header>
        <nav className={styles.trail} aria-label="Percorso">
          <Link className="underlined" href="/">
            Home
          </Link>
          <Link className="underlined" href="/esplora">
            Esplora in 3D
          </Link>
          <Link className="underlined" href="/progetti">
            Progetti
          </Link>
        </nav>
        <h1>{project.metadata.title}</h1>
        <p>{project.metadata.exteriorDescription}</p>
      </header>
      <div className={styles.viewer}>
        {exteriorBuildings(project).map((building) => (
          <BuildingViewer
            key={building.buildingId}
            title={
              building.modelAsset.availability === "available"
                ? building.modelAsset.description
                : project.metadata.title
            }
            exterior={building.exterior}
            readings={project.readings}
            initialView={vista === "progetto" ? "drawing" : "realistic"}
          />
        ))}
      </div>
      <p className={styles.next}>
        La visita dei piani e degli alloggi sarà aggiunta quando saranno
        disponibili planimetrie e modelli d’interni verificati.
      </p>
    </div>
  );
}
