import {
  Mesh,
  type Camera,
  type MeshBasicMaterial,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from "three";

const breath = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Decode off the main thread, then send the pixels to the graphics card. */
export async function warmTexture(renderer: WebGLRenderer, map: Texture) {
  const image = map.image as HTMLImageElement | undefined;
  await image?.decode?.().catch(() => {});
  renderer.initTexture(map);
  await breath();
}

/** Compile and upload what a journey is about to show, so no frame of the
 * camera move has to wait for it. */
export async function warmModel(
  renderer: WebGLRenderer,
  root: Object3D,
  camera: Camera,
  scene: Object3D,
) {
  await renderer.compileAsync(
    root,
    camera,
    scene as Parameters<WebGLRenderer["compileAsync"]>[2],
  );
  const maps = new Set<Texture>();
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const { map, lightMap } = node.material as MeshBasicMaterial;
    if (map) maps.add(map);
    if (lightMap) maps.add(lightMap);
  });
  for (const map of maps) await warmTexture(renderer, map);
}
