import { assemblyModel, orbitRevision } from "../rainaldi/frame-protocol";

export type Point3 = readonly [number, number, number];
export type Transform = {
  position: Point3;
  rotationRadians: Point3;
  scale: Point3;
};
export type Asset =
  | { availability: "missing" | "in-review" }
  | {
      availability: "available";
      src: string;
      description: string;
    };
export type Viewpoint = { position: Point3; target: Point3 };
export type ExplorerExterior = {
  frame: string;
  poster: { src: string; alt: string };
};
export type ExplorerUnit = {
  unitId: string;
  label: string;
  boundary: readonly (readonly [number, number])[]; // Plan-local metres, X/Z
  modelAsset: Asset;
  transform: Transform;
  entry: Viewpoint;
  navigationPoints: readonly { label: string; view: Viewpoint }[];
};
export type ExplorerFloor = {
  floorId: string;
  label: string;
  elevation: number;
  planAsset: Asset;
  planToBuilding: Transform;
  units: readonly ExplorerUnit[];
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
    floors: readonly ExplorerFloor[];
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
      "Osserva i prospetti, le logge e la copertura del palazzo Rainaldi. Il modello dello studio è inserito in un contesto residenziale concettuale.",
    previewDescription:
      "Ruota il modello Rainaldi e osserva l’edificio dall’esterno. La visita di piani e interni sarà aggiunta con le planimetrie e i modelli approvati.",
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
          src: "/__rainaldi/v6/environment/complete.webp",
          alt: "Palazzo Rainaldi con logge e copertura fotovoltaica nel contesto residenziale concettuale",
        },
      },
      floors: [],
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
