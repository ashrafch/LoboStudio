export const frameRevision = "environment-1";
export const editorialRevision = "scroll-71";
export interface EditorialFrameElement extends HTMLIFrameElement {
  readRainaldiProgress?: () => number;
}
export const orbitRevision = "orbit-1";
export const assemblyModel = "/__rainaldi/construction.glb";
export const cinematicModel = "/__rainaldi/model.glb";

export type FrameProbe = "observe" | "fixed";
export const orbitCommands = ["left", "right", "in", "out", "reset"] as const;
export type OrbitCommand = (typeof orbitCommands)[number];
export type FrameMode =
  "construction" | "cinematic" | "immersive" | "editorial";

export function isFrameMode(value: unknown): value is FrameMode {
  return (
    value === "construction" ||
    value === "cinematic" ||
    value === "immersive" ||
    value === "editorial"
  );
}
