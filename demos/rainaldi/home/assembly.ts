import type { Object3D } from "three";

/** Every animated parent has an identity transform in the exported GLB.
 * Scaling about the real lower face keeps the whole component watertight. */
export function prepareAssembly(scene: Object3D) {
  const groups: { node: Object3D; start: number; end: number; base: number }[] =
    [];
  scene.traverse((node) => {
    const span = node.userData.assembly;
    if (span && span.end > span.start) groups.push({ node, ...span });
  });
  if (!groups.length) throw Error("Missing construction hierarchy");
  return (progress: number) => {
    for (const { node, start, end, base } of groups) {
      const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
      const y = t * t * (3 - 2 * t);
      node.visible = y > 0;
      node.scale.y = y || 1;
      node.position.y = y > 0 ? base * (1 - y) : 0;
    }
  };
}
