import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  type Object3D,
} from "three";

// Reflect the same pale sky and warm ground as the stage, solely in the glazing.
export function reflectSkyInGlass(scene: Object3D) {
  const glazing = new Set<MeshStandardMaterial>();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    for (const material of materials) {
      if (
        material instanceof MeshStandardMaterial &&
        material.name === "Vetro Grigio Rainaldi"
      )
        glazing.add(material);
    }
  });
  if (!glazing.size) return;
  const sky = document.createElement("canvas");
  sky.width = 128;
  sky.height = 64;
  const ctx = sky.getContext("2d");
  if (!ctx) return;
  const wash = ctx.createLinearGradient(0, 0, 0, sky.height);
  wash.addColorStop(0, "#9eaead");
  wash.addColorStop(0.45, "#fff6e1");
  wash.addColorStop(0.55, "#827663");
  wash.addColorStop(1, "#3a3b32");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, sky.width, sky.height);
  const texture = new CanvasTexture(sky);
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = SRGBColorSpace;
  const previous = [...glazing].map((material) => {
    const { envMap, envMapIntensity } = material;
    material.envMap = texture;
    material.envMapIntensity = 0.7;
    material.needsUpdate = true;
    return { material, envMap, envMapIntensity };
  });
  return () => {
    for (const { material, envMap, envMapIntensity } of previous) {
      Object.assign(material, { envMap, envMapIntensity, needsUpdate: true });
    }
    texture.dispose();
  };
}
