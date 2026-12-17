export const frameRevision = "environment-1";
export const editorialRevision = "scroll-72";
export interface EditorialFrameElement extends HTMLIFrameElement {
  readRainaldiProgress?: () => number;
}
export const orbitRevision = "orbit-3";
export const assemblyModel = "/__rainaldi/construction.glb";
export const cinematicModel = "/__rainaldi/model.glb";

export const loadingOrder = [
  "startup",
  "listening",
  "model-downloaded",
  "assets-decoded",
  "scene-initialized",
  "first-draw-submitted",
  "pipeline-ready",
  "ready",
] as const;
export type LoadingPhase = (typeof loadingOrder)[number];

export type FrameProbe = "observe" | "fixed";
export const orbitCommands = [
  "left",
  "right",
  "in",
  "out",
  "reset",
  "view-realistic",
  "view-drawing",
  "explode",
  "assemble",
] as const;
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
