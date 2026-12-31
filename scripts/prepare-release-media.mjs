// Collects the media of the public build in out/release-media (git-ignored):
// what the studio authorised, and nothing else from the private archive.
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import previewImages from "../content/preview-images.json" with { type: "json" };

const target = "out/release-media";
const processed = "assets/3d-building/processed/";

// Portrait, client logos and brand live in studio/; loose files in
// archive/unclassified. Only project photographs go out.
const photos = Object.entries(previewImages)
  .filter(([, source]) =>
    /^(projects|archive\/weebly)\//.test([source].flat()[0]),
  )
  .map(([name]) => name);

const copies = [
  ...photos.map((name) => [`.local-media/${name}.webp`, `foto/${name}.webp`]),
  ["demos/rainaldi/dist/home/frame.html", "rainaldi/frame.html"],
  ["demos/rainaldi/dist/home/frame.js", "rainaldi/frame.js"],
  [processed + "rainaldi-construction.glb", "rainaldi/construction.glb"],
  [processed + "floors/web", "rainaldi/floors"],
  [processed + "construction-film/web", "rainaldi/film"],
  [processed + "method-film/web", "metodo"],
];

await fs.rm(target, { recursive: true, force: true });
for (const [from, to] of copies) {
  await fs.cp(from, `${target}/${to}`, { recursive: true });
}

const files = (
  await fs.readdir(target, { recursive: true, withFileTypes: true })
)
  .filter((entry) => entry.isFile())
  .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/"))
  .sort();
let bytes = 0;
const sums = [];
for (const file of files) {
  const data = await fs.readFile(file);
  bytes += data.length;
  const hash = createHash("sha256").update(data).digest("hex");
  sums.push(`${hash}  ${file.slice(target.length + 1)}`);
}
await fs.writeFile(`${target}/SHA256SUMS`, sums.join("\n") + "\n");
console.log(
  `${files.length} file, ${(bytes / 1e6).toFixed(1)} MB in ${target} (${photos.length} fotografie)`,
);
