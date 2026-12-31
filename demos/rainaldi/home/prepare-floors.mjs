// Pack the Blender floors for the web: node home/prepare-floors.mjs [P1 P3 …]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  meshopt,
  prune,
  textureCompress,
  weld,
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dir = new URL(
  "../../../assets/3d-building/processed/floors/",
  import.meta.url,
);
const file = (name) => fileURLToPath(new URL(name, dir));
await mkdir(file("web"), { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const names = process.argv.slice(2);

/** Edge-preserving 5 × 5 filter: removes the bake grain, keeps sun edges. */
function denoise(source, size) {
  const out = Buffer.alloc(source.length);
  const range = new Float32Array(256).map((_, d) => Math.exp(-(d * d) / 450));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 3;
      const luma = source[o + 1];
      if (!source[o] && !luma && !source[o + 2]) continue;
      let r = 0,
        g = 0,
        b = 0,
        w = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(size - 1, y + 2); j++)
        for (let i = Math.max(0, x - 2); i <= Math.min(size - 1, x + 2); i++) {
          const q = (j * size + i) * 3;
          if (!source[q] && !source[q + 1] && !source[q + 2]) continue;
          const k = range[Math.abs(source[q + 1] - luma)];
          r += source[q] * k;
          g += source[q + 1] * k;
          b += source[q + 2] * k;
          w += k;
        }
      out[o] = r / w + 0.5;
      out[o + 1] = g / w + 0.5;
      out[o + 2] = b / w + 0.5;
    }
  return out;
}

for (const name of names.length
  ? names
  : ["PT", "P1", "P3", "P4", "contesto"]) {
  const doc = await io.read(file(name + "-raw.glb"));
  await doc.transform(
    dedup(),
    weld(),
    prune({ keepAttributes: true }),
    textureCompress({ encoder: sharp, targetFormat: "webp", quality: 84 }),
    meshopt({
      encoder: MeshoptEncoder,
      level: "medium",
      quantizeTexcoord: 16,
    }),
  );
  await io.write(file(`web/${name}.glb`), doc);
  const raw = await readFile(file(name + "-light.rgb"));
  const size = Math.sqrt(raw.length / 3);
  const image = sharp(denoise(denoise(raw, size), size), {
    raw: { width: size, height: size, channels: 3 },
  });
  await writeFile(
    file(`web/${name}-light.webp`),
    await image.clone().webp({ quality: 86, smartSubsample: true }).toBuffer(),
  );
  await writeFile(
    file(`web/${name}-light-2k.webp`),
    await image.clone().resize(2048).webp({ quality: 82 }).toBuffer(),
  );
  // Beauty render for the Home preview (scripts/rainaldi/floor-plans.py).
  const plan = file(`plans/${name}.png`);
  if (existsSync(plan))
    await sharp(plan)
      .webp({ quality: 86, alphaQuality: 90 })
      .toFile(file(`web/plan-${name}.webp`));
  const kb = async (n) => Math.round((await stat(file("web/" + n))).size / 1e3);
  console.log(
    name,
    size + "px",
    await kb(name + ".glb"),
    "KB model,",
    await kb(name + "-light.webp"),
    "/",
    await kb(name + "-light-2k.webp"),
    "KB light",
  );
}
