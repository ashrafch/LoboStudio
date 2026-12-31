import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
  type Object3D,
  type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Floor } from "../../../components/explorer/floors";
import { applyCutaway } from "./cutaway";

const base = "/__rainaldi/floors/";
/** The baker stores irradiance / 3 in sRGB; Basic materials divide by π. */
const lightScale = 3 * Math.PI * 0.9;

export type FloorModel = { root: Group; ceiling: Mesh };

/** Floors ship with their light already computed by Cycles: unlit materials
 * read it from a second UV set, so interiors cost no real-time lights. */
export function createFloorLibrary(compact: boolean, anisotropy: number) {
  const assets = new Map<string, Promise<Group>>();
  const models = new Map<string, Promise<FloorModel>>();
  const disposables: { dispose(): void }[] = [];

  function asset(name: string) {
    let pending = assets.get(name);
    if (!pending) {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      pending = Promise.all([
        loader.loadAsync(base + name + ".glb"),
        new TextureLoader().loadAsync(
          base + name + (compact ? "-light-2k.webp" : "-light.webp"),
        ),
      ]).then(([gltf, light]) => {
        light.flipY = false;
        light.colorSpace = SRGBColorSpace;
        light.channel = 1;
        light.anisotropy = Math.min(4, anisotropy);
        disposables.push(light);
        dress(gltf.scene, light);
        return gltf.scene;
      });
      pending.catch(() => assets.delete(name));
      assets.set(name, pending);
    }
    return pending;
  }

  function dress(scene: Object3D, light: Texture) {
    const converted = new Map<string, MeshBasicMaterial>();
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      disposables.push(node.geometry);
      const source = node.material as MeshStandardMaterial;
      let material = converted.get(source.name);
      if (!material) {
        const glass = source.name.endsWith("glass");
        const flat = source.name.endsWith("-cap");
        material = new MeshBasicMaterial({
          name: source.name,
          color: glass ? 0xcfdcdd : source.color,
          map: source.map,
          fog: false,
          ...(glass
            ? {
                transparent: true,
                opacity: 0.16,
                depthWrite: false,
                side: DoubleSide,
              }
            : flat
              ? { toneMapped: false }
              : { lightMap: light, lightMapIntensity: lightScale }),
        });
        if (source.map) {
          source.map.anisotropy = anisotropy;
          disposables.push(source.map);
        }
        applyCutaway(
          material,
          /-(wall|facade)/.test(source.name) ? "floor" : "furniture",
        );
        disposables.push(material);
        converted.set(source.name, material);
      }
      node.material = material;
      node.castShadow = node.receiveShadow = false;
    });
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
          const ceiling = new Mesh(
            new PlaneGeometry(x1 - x0 - 0.4, y1 - y0 - 0.4),
            surface,
          );
          ceiling.rotation.x = Math.PI / 2; // faces down: invisible from above
          ceiling.position.set(
            (x0 + x1) / 2,
            floor.base + 2.68,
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
