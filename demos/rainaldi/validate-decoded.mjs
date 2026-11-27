import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import validator from "gltf-validator";
import { writeFile } from "node:fs/promises";
await MeshoptDecoder.ready;
const file = process.argv[2];
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(file);
const ext = doc
  .getRoot()
  .listExtensionsUsed()
  .find((x) => x.extensionName === "EXT_meshopt_compression");
if (!ext) throw Error("Meshopt extension missing");
ext.dispose();
const bytes = await io.writeBinary(doc);
const report = await validator.validateBytes(bytes, { maxIssues: 20000 });
const summary = {
  bytes: bytes.length,
  errors: report.issues.numErrors,
  warnings: report.issues.numWarnings,
  truncated: report.issues.truncated,
  messages: report.issues.messages.filter((m) => m.severity === 0).slice(0, 6),
};
await writeFile(file + ".decoded.json", JSON.stringify(summary, null, 2));
console.log(summary);
process.exitCode = summary.errors ? 1 : 0;
