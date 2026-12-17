import {
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Material,
  type Object3D,
} from "three";

/** Design view for the Explorer: the studio model as a white architectural
 * maquette with drawn edges, plus an exploded reading of the five levels.
 * Only presentation changes; geometry and the assembly hierarchy stay intact. */
export type DesignView = "realistic" | "drawing";

const levelOrder = ["PT", "P1", "P2", "P3", "P4"];
const explodeStep = 3.4; // metres between levels when fully exploded

function levelIndex(name: string) {
  const level = levelOrder.indexOf(name.split("-")[0]);
  if (level >= 0) return level;
  return name === "roof" || name === "photovoltaic" ? levelOrder.length : -1;
}

export function createDesignModes(
  root: Object3D,
  environment: () => Object3D | undefined,
  invalidate: () => void,
) {
  const paper = new MeshLambertMaterial({ color: 0xf2efe7 });
  const glass = new MeshBasicMaterial({
    color: 0xb7c9cf,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const ink = new LineBasicMaterial({ color: 0x34352f });
  paper.polygonOffset = true;
  paper.polygonOffsetFactor = 1;
  paper.polygonOffsetUnits = 1;

  const meshes: { mesh: Mesh; original: Material | Material[] }[] = [];
  const levels: { children: Object3D[]; index: number; base: number[] }[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh)
      meshes.push({ mesh: node, original: node.material });
    if (node.userData.assembly || node.name === "site") {
      const index = levelIndex(node.name);
      if (index > 0)
        levels.push({
          children: node.children,
          index,
          base: node.children.map((child) => child.position.y),
        });
    }
  });

  let edges: LineSegments[] | undefined;
  let edgeJob = 0;
  let view: DesignView = "realistic";
  let explode = 0;
  let animation = 0;

  // Edge extraction is spread over frames to avoid one long main-thread task.
  function buildEdges() {
    if (edges) return;
    edges = [];
    const list = edges;
    let i = 0;
    const step = () => {
      const started = performance.now();
      while (i < meshes.length && performance.now() - started < 12) {
        const { mesh } = meshes[i++];
        if (!mesh.visible && !mesh.parent?.visible) continue;
        const line = new LineSegments(
          new EdgesGeometry(mesh.geometry, 30),
          ink,
        );
        line.name = "design-edges";
        line.visible = view === "drawing";
        line.raycast = () => {};
        mesh.add(line);
        list.push(line);
      }
      invalidate();
      if (i < meshes.length) edgeJob = requestAnimationFrame(step);
    };
    step();
  }

  function isGlass(material: Material | Material[]) {
    const m = Array.isArray(material) ? material[0] : material;
    return m.transparent && m.opacity < 0.9;
  }

  function setView(next: DesignView) {
    view = next;
    const drawing = next === "drawing";
    for (const { mesh, original } of meshes)
      mesh.material = drawing ? (isGlass(original) ? glass : paper) : original;
    if (drawing) buildEdges();
    for (const line of edges ?? []) line.visible = drawing;
    const env = environment();
    if (env) env.visible = !drawing;
    invalidate();
  }

  function applyExplode(amount: number) {
    explode = amount;
    for (const { children, index, base } of levels)
      children.forEach((child, i) => {
        child.position.y = base[i] + index * explodeStep * amount;
      });
    invalidate();
  }

  function setExploded(on: boolean, immediate: boolean) {
    cancelAnimationFrame(animation);
    const from = explode,
      to = on ? 1 : 0;
    if (immediate) return applyExplode(to);
    const start = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / 900);
      applyExplode(from + (to - from) * (t * t * (3 - 2 * t)));
      if (t < 1) animation = requestAnimationFrame(tick);
    };
    tick();
  }

  return {
    setView,
    setExploded,
    dispose() {
      cancelAnimationFrame(edgeJob);
      cancelAnimationFrame(animation);
      setView("realistic");
      applyExplode(0);
      for (const line of edges ?? []) {
        line.removeFromParent();
        line.geometry.dispose();
      }
      paper.dispose();
      glass.dispose();
      ink.dispose();
    },
  };
}
