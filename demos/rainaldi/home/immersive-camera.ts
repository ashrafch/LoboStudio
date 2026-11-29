import type { PerspectiveCamera } from "three";
import type { Key } from "../cinematic/chapters";
import { pose } from "../cinematic/path";

// Coordinates in the GLB's local metre scale. The project core sits near
// x=0, z=-2 and the photovoltaic array reaches about y=16.5.
export const immersiveKeys: Key[] = [
  { at: 0, eye: [37, 23, -33], target: [0, 6.4, -1], fov: 39, chapter: 0 },
  { at: 0.12, eye: [33, 16, -26], target: [0, 4, -1], fov: 38, chapter: 1 },
  { at: 0.3, eye: [28, 11, -22], target: [0, 5.2, -2], fov: 38, chapter: 2 },
  { at: 0.49, eye: [25, 13, -10], target: [1, 8.2, -2], fov: 41, chapter: 3 },
  { at: 0.68, eye: [25, 20, 9], target: [0, 10.5, -3], fov: 39, chapter: 4 },
  { at: 0.82, eye: [26, 24, 25], target: [0, 9.4, -2], fov: 39, chapter: 5 },
  { at: 0.94, eye: [27, 27, 39], target: [0, 7.6, -2], fov: 37, chapter: 5 },
  { at: 1, eye: [26, 27, 42], target: [0, 7.6, -2], fov: 37, chapter: 5 },
];

export function immersivePose(
  camera: PerspectiveCamera,
  p: number,
  aspect: number,
) {
  const portrait = aspect < 1.06;
  pose(camera, p, aspect, false, 0, 0, immersiveKeys, portrait ? 1.22 : 1.1);
  camera.far = 320;
  const width = 1000 * aspect;
  camera.setViewOffset(
    width,
    1000,
    portrait ? 0 : -0.17 * width,
    portrait ? 140 : 20,
    width,
    1000,
  );
}

const editorialKeys: Key[] = [
  { at: 0, eye: [34, 29, -38], target: [0, 4, -2], fov: 41, chapter: 0 },
  { at: 0.17, eye: [33, 13, -30], target: [0, 4, -2], fov: 39, chapter: 1 },
  { at: 0.38, eye: [33, 14, -19], target: [0, 6, -2], fov: 42, chapter: 2 },
  { at: 0.54, eye: [32, 16, -3], target: [1, 8, -2], fov: 44, chapter: 2 },
  { at: 0.66, eye: [34, 20, 13], target: [0, 9, -2], fov: 43, chapter: 3 },
  { at: 0.82, eye: [36, 25, 30], target: [0, 8, -2], fov: 39, chapter: 4 },
  { at: 1, eye: [35, 26, 39], target: [0, 7, -2], fov: 39, chapter: 4 },
];

export function editorialPose(
  camera: PerspectiveCamera,
  p: number,
  aspect: number,
) {
  pose(camera, p, aspect, false, 0, 0, editorialKeys, 1.32);
  camera.far = 320;
  // Track across the elevation, leaving the upper margin free for the titles.
  // Normalized sensor offsets keep the composition continuous on resize.
  const width = 1000 * aspect;
  const horizontal = aspect > 1 ? -0.065 * Math.sin(2 * Math.PI * p) : 0;
  // A panoramic viewport shares its lower margin with the caption and links.
  // Blend the lens across aspect ratios, including tablets in either orientation.
  const landscape = Math.max(0, Math.min(1, (aspect - 0.85) / 0.65));
  camera.zoom = 0.9 - 0.23 * landscape;
  const vertical = 0.025 + 0.07 * landscape - 0.052 * Math.cos(Math.PI * p);
  camera.setViewOffset(
    width,
    1000,
    width * horizontal,
    1000 * vertical,
    width,
    1000,
  );
}
