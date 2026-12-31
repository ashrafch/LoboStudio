import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  TextureLoader,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { applyCutaway, type CutRole } from "./cutaway";

export const media = "/__rainaldi/floors/";
/** The baker stores irradiance / 3 in sRGB; Basic materials divide by π. */
const lightScale = 3 * Math.PI * 0.9;

/** Models that ship with their light already computed by Cycles: unlit
 * materials read it from a second UV set, so they cost no real-time lights. */
export async function loadBaked(
  name: string,
  { compact, anisotropy }: { compact: boolean; anisotropy: number },
  role: (material: string) => CutRole,
  fog = false,
) {
  const disposables: { dispose(): void }[] = [];
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const [{ scene }, light] = await Promise.all([
    loader.loadAsync(media + name + ".glb"),
    new TextureLoader().loadAsync(
      media + name + (compact ? "-light-2k.webp" : "-light.webp"),
    ),
  ]);
  light.flipY = false;
  light.colorSpace = SRGBColorSpace;
  light.channel = 1;
  light.anisotropy = Math.min(4, anisotropy);
  disposables.push(light);
  dress(scene, light);
  return { scene, disposables };

  function dress(root: Object3D, lightMap: Texture) {
    const converted = new Map<string, MeshBasicMaterial>();
    root.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      disposables.push(node.geometry);
      const source = node.material as MeshStandardMaterial;
      let material = converted.get(source.name);
      if (!material) {
        const glass = source.name.endsWith("-glass") && !fog;
        const flat = source.name.endsWith("-cap");
        material = new MeshBasicMaterial({
          name: source.name,
          color: glass ? 0xcfdcdd : source.color,
          map: source.map,
          fog,
          ...(glass
            ? {
                transparent: true,
                opacity: 0.16,
                depthWrite: false,
                side: DoubleSide,
              }
            : flat
              ? { toneMapped: false }
              : { lightMap, lightMapIntensity: lightScale }),
        });
        if (source.map) {
          source.map.anisotropy = anisotropy;
          disposables.push(source.map);
        }
        applyCutaway(material, role(source.name));
        disposables.push(material);
        converted.set(source.name, material);
      }
      node.material = material;
      node.castShadow = node.receiveShadow = false;
    });
  }
}
