// Assemble the VidoGrid clips of the Studio method film: paper sketch →
// 3D model on screen → construction site → finished building.
// Run from the repository root:  node scripts/studio/assemble-method.mjs
// Inputs:  assets/3d-building/processed/method-film/clips/M1.mp4 … MN.mp4
//          (each clip starts where the previous one ends).
// Outputs: assets/3d-building/processed/method-film/web/
//          metodo.mp4 / metodo-mobile.mp4  short-GOP H.264 for scroll scrubbing
//          metodo-poster.webp / metodo-end.webp
//          method.json  segments, durations, phase starts and digests
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = "assets/3d-building/processed/method-film";
const clips = join(root, "clips");
const web = join(root, "web");
const tmp = join(root, "tmp");
mkdirSync(web, { recursive: true });
mkdirSync(tmp, { recursive: true });

const files = readdirSync(clips)
  .filter((f) => /^M\d+\.mp4$/.test(f))
  .sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)));
if (!files.length) throw Error("No clips in " + clips);

const run = (args) =>
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...args]);
const probe = (f) =>
  Number(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=nw=1:nk=1",
      f,
    ]).toString(),
  );

const blend = Number(process.env.METHOD_BLEND ?? 0.5);
const parts = files.map((file, i) => {
  const out = join(tmp, `n${i}.mp4`);
  run([
    "-i",
    join(clips, file),
    "-an",
    "-vf",
    "fps=24,scale=1600:-2:flags=lanczos,format=yuv420p,settb=AVTB",
    "-c:v",
    "libx264",
    "-crf",
    "16",
    "-preset",
    "slow",
    out,
  ]);
  return { file, duration: probe(out) };
});

const master = join(tmp, "master.mp4");
let graph = "";
let last = "[0:v]";
let offset = 0;
const starts = [0];
for (let i = 1; i < parts.length; i++) {
  offset += parts[i - 1].duration - blend;
  starts.push(offset + blend / 2);
  graph += `${last}[${i}:v]xfade=transition=fade:duration=${blend}:offset=${offset.toFixed(3)}[x${i}];`;
  last = `[x${i}]`;
}
run([
  ...parts.flatMap((_, i) => ["-i", join(tmp, `n${i}.mp4`)]),
  ...(parts.length > 1
    ? ["-filter_complex", graph.slice(0, -1), "-map", last]
    : ["-map", "0:v"]),
  "-c:v",
  "libx264",
  "-crf",
  "16",
  "-preset",
  "slow",
  "-pix_fmt",
  "yuv420p",
  master,
]);

// The film plays in a compact frame, so it is lighter than the hero.
for (const [name, size, crf] of [
  ["metodo.mp4", 1280, process.env.METHOD_CRF ?? "35"],
  ["metodo-mobile.mp4", 854, process.env.METHOD_MOBILE_CRF ?? "36"],
])
  run([
    "-i",
    master,
    "-vf",
    `fps=15,scale=${size}:-2:flags=lanczos`,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    crf,
    "-g",
    "8",
    "-bf",
    "0",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    join(web, name),
  ]);
const film = join(web, "metodo.mp4");
const total = probe(film);
run([
  "-i",
  film,
  "-frames:v",
  "1",
  "-c:v",
  "libwebp",
  "-quality",
  "75",
  join(web, "metodo-poster.webp"),
]);
run([
  "-sseof",
  "-0.3",
  "-i",
  film,
  "-frames:v",
  "1",
  "-c:v",
  "libwebp",
  "-quality",
  "78",
  join(web, "metodo-end.webp"),
]);

const digest = (f) =>
  createHash("sha256").update(readFileSync(f)).digest("hex");
const names = [
  "metodo.mp4",
  "metodo-mobile.mp4",
  "metodo-poster.webp",
  "metodo-end.webp",
];
writeFileSync(
  join(root, "method.json"),
  JSON.stringify(
    {
      generated: new Date().toISOString(),
      duration: total,
      blend,
      segments: parts,
      // Share of the film at which each clip takes over.
      clipStarts: starts.map((s) => Number((s / total).toFixed(3))),
      files: Object.fromEntries(names.map((f) => [f, digest(join(web, f))])),
    },
    null,
    2,
  ),
);
console.log(`${files.length} clips → ${total.toFixed(2)} s, ${film}`);
