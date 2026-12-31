import { Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from "three";
import type { Floor } from "../../../components/explorer/floors";
import { loadBaked } from "./baked";
import { applyCutaway } from "./cutaway";

export type FloorModel = { root: Group; ceiling: Mesh };

/** The furnished floors, loaded once and shared by the storeys that repeat. */
export function createFloorLibrary(compact: boolean, anisotropy: number) {
  const assets = new Map<string, Promise<Group>>();
  const models = new Map<string, Promise<FloorModel>>();
  const disposables: { dispose(): void }[] = [];

  function asset(name: string) {
    let pending = assets.get(name);
    if (!pending) {
      pending = loadBaked(name, { compact, anisotropy }, (material) =>
        /-(wall|facade)/.test(material) ? "floor" : "furniture",
      ).then((baked) => {
        disposables.push(...baked.disposables);
        return baked.scene;
      });
      pending.catch(() => assets.delete(name));
      assets.set(name, pending);
    }
    return pending;
  }

  return {
    /** Floors that share a plan reuse geometry, textures and light. */
    load(floor: Floor) {
      let pending = models.get(floor.id);
      if (!pending) {
        pending = asset(floor.asset.name).then((scene) => {
          const root = new Group();
          root.name = "Floor-" + floor.id;
          const copy = scene.clone();
          copy.position.y += floor.asset.lift;
          root.add(copy);
          const [x0, y0, x1, y1] = floor.body;
          const surface = new MeshBasicMaterial({
            color: new Color(0xe2ddd2),
            fog: false,
          });
          surface.toneMapped = false;
          applyCutaway(surface, "context");
          const ceiling = new Mesh(
            new PlaneGeometry(x1 - x0 - 0.4, y1 - y0 - 0.4),
            surface,
          );
          ceiling.rotation.x = Math.PI / 2; // faces down: invisible from above
          ceiling.position.set(
            (x0 + x1) / 2,
            floor.base + 2.65,
            -(y0 + y1) / 2,
          );
          ceiling.visible = false;
          root.add(ceiling);
          disposables.push(surface, ceiling.geometry);
          root.visible = false;
          return { root, ceiling };
        });
        pending.catch(() => models.delete(floor.id));
        models.set(floor.id, pending);
      }
      return pending;
    },
    dispose() {
      for (const item of disposables) item.dispose();
      assets.clear();
      models.clear();
    },
  };
}
