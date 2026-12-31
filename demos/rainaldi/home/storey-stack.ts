import type { Object3D } from "three";
import {
  floorIds,
  type Floor,
  type FloorId,
} from "../../../components/explorer/floors";
import { cut } from "./cutaway";
import type { FloorModel } from "./floor-model";

/** Walls of an open floor stop just under the ceiling and never change
 * height, from the plan down to the rooms. */
export const wallTop = 2.66;
const slab = 2.72; // lower face of the slab above
const whole = floorIds.length;

export type Interior = { floor: Floor; model: FloorModel };
type Storey = { index: number; children: Object3D[]; base: number[] };
type Moving = { index: number; children: Object3D[]; base: number[] };

/** The building as a stack: opening a floor lifts what stands above it, and
 * the furnished floor is already underneath when the lid leaves. */
export function createStoreyStack(scene: Object3D) {
  let storeys: Storey[] | null = null;
  let shown: Interior | null = null;
  let lid: Moving[] = [];
  let landing: (() => void) | null = null;

  function levels() {
    if (storeys) return storeys;
    const root = scene.getObjectByName("AssemblyRoot");
    if (!root) return [];
    const list: Storey[] = [];
    root.traverse((node) => {
      if (!node.userData.assembly || node.name === "site") return;
      const own = floorIds.indexOf(node.name.split("-")[0] as FloorId);
      list.push({
        index: own < 0 ? whole : own,
        children: node.children,
        base: node.children.map((child) => child.position.y),
      });
    });
    return (storeys = list);
  }
  const level = (item: Interior | null) =>
    item ? floorIds.indexOf(item.floor.id) : whole;

  function lay(item: Moving, offset: number) {
    item.children.forEach((child, i) => {
      child.position.y = item.base[i] + offset;
    });
  }
  function present(item: Interior) {
    if (!item.model.root.parent) scene.add(item.model.root);
    item.model.root.visible = true;
  }

  /** Rest state of one floor, or of the whole building. */
  function settle(next: Interior | null) {
    landing = null;
    for (const item of lid) lay(item, 0);
    lid = [];
    if (shown && shown !== next) shown.model.root.visible = false;
    shown = next;
    if (next) present(next);
    const top = next ? level(next) : Infinity;
    for (const { index, children } of levels())
      for (const child of children) child.visible = index < top;
    cut.uLid.value = 0;
    cut.uGlow.value = 0;
    cut.uCut.value = next ? next.floor.base + wallTop : 100;
    cut.uLidFrom.value = next ? next.floor.base + slab : 100;
  }

  /** Returns the pose of the lid for t = 0 (start) … 1 (arrived). */
  function travel(next: Interior | null) {
    landing?.(); // a journey cut short lands before the next one leaves
    const before = shown;
    settle(before);
    const from = level(before);
    const to = level(next);
    const land = () => settle(next);
    const end = () => {
      if (landing === land) land();
    };
    landing = land;
    if (from === to) return { set() {}, end };
    const low = Math.min(from, to);
    const high = Math.max(from, to);
    const opening = to < from;
    const below = (opening ? next : before)!;
    const above = opening ? before : next;
    present(below);
    lid = levels().filter(
      ({ index }) => index > low && (high === whole || index < high),
    );
    for (const { index, children } of levels())
      for (const child of children)
        child.visible = index < low || lid.some((item) => item.index === index);
    if (above) {
      present(above);
      const { root } = above.model;
      lid = [...lid, { index: high, children: [root], base: [0] }];
    }
    cut.uCut.value = below.floor.base + wallTop;
    cut.uLidFrom.value = below.floor.base + slab;
    return {
      set(t: number) {
        if (landing !== land) return;
        const away = opening ? t : 1 - t;
        const rise = 1 - Math.pow(1 - away, 2.2);
        for (const item of lid)
          lay(item, rise * (1.6 + (item.index - low) * 1.9));
        const fade = Math.max(0, Math.min(1, (away - 0.16) / 0.72));
        cut.uLid.value = fade * fade * (3 - 2 * fade);
        cut.uGlow.value = Math.sin(Math.PI * Math.min(1, away * 1.15)) * 0.8;
      },
      end,
    };
  }

  return { settle, travel, shown: () => shown };
}
