// Run from any directory. Both inputs are existing Phase 1 derivatives.
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  join,
  prune,
  weld,
  meshopt,
  textureCompress,
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { constants } from "node:fs";
import { copyFile, mkdir, open, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const dir = new URL("../../../assets/3d-building/processed/", import.meta.url);
const file = (n) => fileURLToPath(new URL(n, dir));
const fd = await open(file("rainaldi-reference.glb"));
let reference;
try {
  const header = Buffer.alloc(20);
  await fd.read(header, 0, 20, 0);
  const json = Buffer.alloc(header.readUInt32LE(12));
  await fd.read(json, 0, json.length, 20);
  reference = JSON.parse(json);
} finally {
  await fd.close();
}
const paths = new Map();
function visit(i, ancestors) {
  const node = reference.nodes[i],
    path = [...ancestors, node.name];
  if (node.mesh !== undefined) {
    if (paths.has(node.name))
      throw Error("Duplicate source name: " + node.name);
    paths.set(node.name, path);
  }
  for (const child of node.children ?? []) visit(child, path);
}
for (const n of reference.scenes[0].nodes) visit(n, []);
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(file("rainaldi-selection.glb")),
  scene = doc.getRoot().listScenes()[0],
  groups = new Map();
function assign(path) {
  const [level, layer] = path[2].split("_"),
    part = path.slice(3).join("/");
  if (
    level === "PT" &&
    /Confine|Z_Esterni|parcheggi|verde_|pavimentazione_esterna/i.test(part)
  )
    return ["site", 0, 0];
  if (level === "COP")
    return /Viessmann/i.test(part)
      ? ["photovoltaic", 0.595, 0.65]
      : ["roof", 0.545, 0.608];
  const floor = ["PT", "P1", "P2", "P3", "P4"].indexOf(level);
  if (floor < 0) throw Error("Unclassified layer " + level);
  const start = floor * 0.107;
  if (/Porta_|Finestra|Infiss|Vetrat|Brise_soleil/i.test(part))
    return [level + "-openings", start + 0.048, start + 0.128];
  if (layer === "Solaio" && /Solaio_Strutturale/.test(part))
    return [level + "-slab", start - 0.035, start + 0.033];
  return [level + "-envelope", start + 0.006, start + 0.105];
}
const sourceNodes = scene.listChildren();
for (const node of sourceNodes) {
  const path = paths.get(node.getName());
  if (!path || !node.getMesh())
    throw Error("Unmatched selection node: " + node.getName());
  const [name, start, end] = assign(path);
  let group = groups.get(name);
  if (!group) {
    group = { node: doc.createNode(name), start, end, min: Infinity, count: 0 };
    groups.set(name, group);
    scene.addChild(group.node);
  }
  group.min = Math.min(group.min, getBounds(node).min[1]);
  group.count++;
  scene.removeChild(node);
  group.node.addChild(node);
}
for (const group of groups.values())
  group.node.setExtras({
    assembly: { start: group.start, end: group.end, base: group.min },
  });
await doc.transform(
  dedup(),
  join(),
  weld(),
  prune(),
  textureCompress({
    encoder: sharp,
    targetFormat: "webp",
    resize: [1536, 1536],
  }),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);
if ([...groups.values()].some((g) => !g.node.listChildren().length))
  throw Error("Assembly group lost during optimisation");
await io.write(file("rainaldi-construction.glb"), doc);
await mkdir(file("home"), { recursive: true });
for (const poster of ["start.webp", "start-portrait.webp"]) {
  try {
    await copyFile(
      file("rainaldi-poster.webp"),
      file("home/" + poster),
      constants.COPYFILE_EXCL,
    );
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
}
await writeFile(
  file("home/assembly.json"),
  JSON.stringify(
    Object.fromEntries(
      [...groups].map(([name, { start, end, count, min }]) => [
        name,
        { start, end, count, min },
      ]),
    ),
    null,
    2,
  ),
);
console.log(sourceNodes.length, "components,", groups.size, "assembly groups");
