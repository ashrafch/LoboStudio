import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  type Object3D,
} from "three";
import { revealEnd } from "../../../components/rainaldi/hero-timeline";
import { prepareAssembly } from "./assembly";

export function immersiveAssemblyProgress(p: number) {
  return 0.65 * Math.min(1, p / revealEnd) ** 1.22;
}

export function prepareEditorialAssembly(scene: Object3D) {
  const assemble = prepareAssembly(scene);
  return (p: number) => assemble(immersiveAssemblyProgress(p));
}

export function prepareImmersiveAssembly(scene: Object3D) {
  const assemble = prepareAssembly(scene);
  const vertices: number[] = [];
  for (const group of scene.children) {
    if (!/^(?:P[1-4]-slab|roof)$/.test(group.name)) continue;
    const bounds = new Box3().setFromObject(group);
    const center = bounds.min.clone().add(bounds.max).multiplyScalar(0.5);
    const size = bounds.max.clone().sub(bounds.min);
    const box = new BoxGeometry(size.x, size.y, size.z);
    const edges = new EdgesGeometry(box);
    edges.translate(center.x, center.y, center.z);
    vertices.push(...edges.getAttribute("position").array);
    box.dispose();
    edges.dispose();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  const trace = new LineSegments(
    geometry,
    new LineBasicMaterial({
      color: 0x545b50,
      transparent: true,
      opacity: 0.47,
      depthWrite: false,
    }),
  );
  scene.add(trace);

  return (p: number) => {
    // Map the existing .65 endpoint onto .82 of the new scroll runway.
    assemble(immersiveAssemblyProgress(p));
    const t = Math.min(1, p / 0.27);
    trace.visible = t < 1;
    trace.material.opacity = 0.47 * (1 - t * t * (3 - 2 * t));
  };
}
