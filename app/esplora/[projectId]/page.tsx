import Link from "next/link";
import { notFound } from "next/navigation";
import { BuildingViewer } from "@/components/explorer/building-viewer";
import { availableExperiences } from "@/components/explorer/catalog";
import { exteriorBuildings } from "@/components/explorer/manifest";
import styles from "@/components/explorer/explorer.module.css";
import { resolveFocus } from "@/components/explorer/floors";
import { pageMetadata } from "@/content/metadata";

type Props = {
  params: Promise<{ projectId: string }>;
  searchParams?: Promise<{
    vista?: string;
    piano?: string;
    alloggio?: string;
  }>;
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
  const { vista, piano, alloggio } = (await searchParams) ?? {};
  const project = availableExperiences().find(
    (item) => item.projectId === projectId,
  );
  if (!project) notFound();

  return (
    <div className={styles.experience}>
      {exteriorBuildings(project).map((building, index) => (
        <BuildingViewer
          key={building.buildingId}
          title={
            building.modelAsset.availability === "available"
              ? building.modelAsset.description
              : project.metadata.title
          }
          exterior={building.exterior}
          readings={project.readings}
          floors={building.floors}
          initialView={vista === "progetto" ? "drawing" : "realistic"}
          initialFocus={
            building.floors.length
              ? resolveFocus({ floor: piano, unit: alloggio })
              : undefined
          }
        >
          {index === 0 && (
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
          )}
        </BuildingViewer>
      ))}
    </div>
  );
}
