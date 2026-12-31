import { assemblyModel, orbitRevision } from "../rainaldi/frame-protocol";
import { floors, type Floor } from "./floors";

export type Asset =
  | { availability: "missing" | "in-review" }
  | {
      availability: "available";
      src: string;
      description: string;
    };
export type ExplorerExterior = {
  frame: string;
  poster: { src: string; alt: string };
  /** Silent loop of the visit: `<src>-av1.mp4`, `<src>.mp4`, `<src>.webp`. */
  loop?: { src: string; label: string };
};
/** How a model can be read in the Explorer. Every project offers the realistic
 * view; the design view (white maquette with edges) and the exploded levels
 * need assembly groups named by level in the GLB. */
export type ExplorerReading = "realistic" | "design" | "exploded";
export type ExplorerProject = {
  projectId: string;
  portfolioSlug?: string;
  readings: readonly ExplorerReading[];
  /** Optional scroll film of the construction, shown on the Home. */
  film?: { href: string; label: string };
  metadata: {
    title: string;
    exteriorDescription: string;
    previewDescription: string;
  };
  buildings: readonly {
    buildingId: string;
    modelAsset: Asset;
    exterior?: ExplorerExterior;
    floors: readonly Floor[];
  }[];
};

export const rainaldiExplorer: ExplorerProject = {
  projectId: "rainaldi",
  readings: ["realistic", "design", "exploded"],
  film: {
    href: "/?hero=film",
    label: "Film del cantiere · ricostruzione illustrativa",
  },
  metadata: {
    title: "Rainaldi",
    exteriorDescription:
      "Osserva il palazzo dall’esterno, apri un piano ed entra negli alloggi. Il contesto residenziale è concettuale.",
    previewDescription:
      "Ruota il palazzo, apri un piano per vederne la pianta dall’alto ed entra negli alloggi, stanza per stanza.",
  },
  buildings: [
    {
      buildingId: "rainaldi",
      modelAsset: {
        availability: "available",
        src: assemblyModel,
        description: "Modello esterno Rainaldi",
      },
      exterior: {
        frame: "/__rainaldi/frame.html?mode=orbit&rev=" + orbitRevision,
        poster: {
          src: "/__rainaldi/floors/poster.webp",
          alt: "Palazzo Rainaldi con logge e copertura fotovoltaica nel contesto residenziale concettuale",
        },
        loop: {
          src: "/__rainaldi/floors/teaser",
          label:
            "Il palazzo Rainaldi si apre al secondo piano: pianta dall’alto, alloggio e soggiorno, senza audio",
        },
      },
      floors,
    },
  ],
};

/** Add the studio's next models here, one entry per project, once the GLB
 * derivative, poster and portfolio slug are verified. See
 * docs/3d-hero/CONSTRUCTION_FILM.md#aggiungere-un-progetto-3d. */
export const explorerProjects: readonly ExplorerProject[] = [rainaldiExplorer];

export const readingLabels: Record<ExplorerReading, string> = {
  realistic: "Realistico",
  design: "Progetto",
  exploded: "Piani esplosi",
};

export function exteriorBuildings(project: ExplorerProject) {
  return project.buildings.filter(
    (building): building is typeof building & { exterior: ExplorerExterior } =>
      building.modelAsset.availability === "available" &&
      Boolean(building.exterior),
  );
}
