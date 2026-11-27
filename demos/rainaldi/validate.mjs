import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import validator from "gltf-validator";
const file = process.argv[2];
const bytes = await readFile(file);
const json = JSON.parse(
  bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
);
const primitives = json.meshes.flatMap((mesh) => mesh.primitives);
const triangles = (mesh) =>
  mesh.primitives.reduce(
    (n, p) => n + json.accessors[p.indices ?? p.attributes.POSITION].count / 3,
    0,
  );
const renderedTriangles = json.nodes.reduce(
  (n, node) =>
    n +
    (node.mesh == null
      ? 0
      : triangles(json.meshes[node.mesh]) *
        (node.extensions?.EXT_mesh_gpu_instancing
          ? json.accessors[
              Object.values(
                node.extensions.EXT_mesh_gpu_instancing.attributes,
              )[0]
            ].count
          : 1)),
  0,
);
const start = performance.now();
const report = await validator.validateBytes(bytes, {
  uri: basename(file),
  maxIssues: 200000,
});
const counts = {};
for (const item of report.issues.messages)
  counts[item.code] = (counts[item.code] ?? 0) + 1;
const summary = {
  bytes: bytes.length,
  meshes: json.meshes.length,
  nodes: json.nodes.length,
  primitives: primitives.length,
  renderedTriangles,
  materials: json.materials?.length,
  images: json.images?.length,
  textures: json.textures?.length,
  buffers: json.buffers,
  extensions: json.extensionsUsed,
  errors: report.issues.numErrors,
  warnings: report.issues.numWarnings,
  truncated: report.issues.truncated,
  counts,
  samples: report.issues.messages.filter((m) => m.severity === 0).slice(0, 8),
  validationSeconds: (performance.now() - start) / 1000,
};
await writeFile(file + ".audit.json", JSON.stringify(summary, null, 2));
console.log(
  JSON.stringify({
    ...summary,
    buffers: undefined,
    samples: summary.samples.slice(0, 2),
  }),
);
process.exitCode = summary.errors ? 1 : 0;
