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
export type ExplorerProject = {
  projectId: string;
  metadata: { title: string; previewDescription: string };
  buildings: readonly {
    buildingId: string;
    modelAsset: Asset;
    floors: readonly ExplorerFloor[];
  }[];
};

export const rainaldiExplorer: ExplorerProject = {
  projectId: "rainaldi",
  metadata: {
    title: "Rainaldi",
    previewDescription:
      "Stiamo preparando un percorso dal modello dell’edificio alle piante dei piani e agli spazi degli alloggi.",
  },
  buildings: [
    {
      buildingId: "rainaldi",
      modelAsset: {
        availability: "available",
        src: "/__rainaldi/construction.glb",
        description: "Modello esterno Rainaldi",
      },
      floors: [],
    },
  ],
};
