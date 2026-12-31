// Assemble the approved VidoGrid clips into the scroll-scrubbed Home film.
// Run from the repository root:  node scripts/rainaldi/assemble-film.mjs
// Inputs:  assets/3d-building/processed/construction-film/clips/S1.mp4 … SN.mp4
//          (consecutive clips: each one starts where the previous ends).
//          Veo lands near, not exactly on, the requested last frame, so each
//          join is blended over a short overlap: the camera keeps moving and
//          the small offset between the two frames never shows as a jump.
// Outputs: assets/3d-building/processed/construction-film/web/
//          costruzione-av1.mp4  1920 px, short-GOP AV1 for current browsers
//          costruzione.mp4  1280 px, short-GOP H.264 for the others
//          costruzione-mobile(-av1).mp4  the same pair for phones
//          poster-start.webp / poster-end.webp
//          film.json        segments, durations and digests for the record
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const root = "assets/3d-building/processed/construction-film";
const clips = join(root, "clips");
const web = join(root, "web");
const tmp = join(root, "tmp");
mkdirSync(web, { recursive: true });
mkdirSync(tmp, { recursive: true });

const files = readdirSync(clips)
  .filter((f) => /^S\d+\.mp4$/.test(f))
  .sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)));
if (!files.length) throw Error("No clips in " + clips);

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

const width = 1920; // intermediate master; variants are scaled below
const fps = 24;
const blend = Number(process.env.FILM_BLEND ?? 0.5); // seconds per join
const parts = [];
files.forEach((file, i) => {
  const out = join(tmp, `n${i}.mp4`);
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    join(clips, file),
    "-an",
    "-vf",
    `fps=${fps},scale=${width}:-2:flags=lanczos,format=yuv420p,settb=AVTB`,
    "-c:v",
    "libx264",
    "-crf",
    "16",
    "-preset",
    "slow",
    out,
  ]);
  parts.push({ file, duration: probe(out) });
});
// One continuous master: every join is a short cross-blend of two frames
// that already show almost the same view.
const master = join(tmp, "master.mp4");
const inputs = parts.flatMap((_, i) => ["-i", join(tmp, `n${i}.mp4`)]);
let graph = "";
let last = "[0:v]";
let offset = 0;
for (let i = 1; i < parts.length; i++) {
  offset += parts[i - 1].duration - blend;
  const label = `[x${i}]`;
  graph += `${last}[${i}:v]xfade=transition=fade:duration=${blend}:offset=${offset.toFixed(3)}${label};`;
  last = label;
}
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-y",
  ...inputs,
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
// Every variant shares the timeline. Scroll scrubbing needs fewer frames than
// playback; a keyframe every half second keeps seeking cheap in both
// directions, so reversing the scroll never waits on a long decode.
const h264 = (crf) =>
  `-c:v libx264 -preset slow -crf ${crf} -g 8 -bf 0 -threads 6`.split(" ");
const av1 = (crf) =>
  `-c:v libaom-av1 -crf ${crf} -b:v 0 -cpu-used 6 -row-mt 1 -tiles 2x2 -g 9 -lag-in-frames 9 -threads 8`.split(
    " ",
  );
const variants = [
  ["costruzione-av1.mp4", 1920, 18, av1(process.env.FILM_CRF ?? 51)],
  ["costruzione.mp4", 1280, 15, h264(34)],
  ["costruzione-mobile-av1.mp4", 960, 18, av1(53)],
  ["costruzione-mobile.mp4", 960, 15, h264(36)],
];
for (const [name, size, rate, codec] of variants)
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    master,
    "-vf",
    `fps=${rate},scale=${size}:-2:flags=lanczos`,
    ...codec,
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    join(web, name),
  ]);
const film = join(web, "costruzione-av1.mp4");
const total = probe(film);
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-y",
  "-i",
  film,
  "-frames:v",
  "1",
  "-c:v",
  "libwebp",
  "-quality",
  "72",
  join(web, "poster-start.webp"),
]);
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-y",
  "-sseof",
  "-0.3",
  "-i",
  film,
  "-frames:v",
  "1",
  "-c:v",
  "libwebp",
  "-quality",
  "72",
  join(web, "poster-end.webp"),
]);

// Final HD still: the same view as the last video frame, remastered on
// VidoGrid. The hero crossfades into it and holds it before the page goes on.
const facade = join(root, "photo", "facade-hd.png");
if (existsSync(facade))
  for (const [name, w, h, q] of [
    ["facade.webp", 2560, 1440, "82"],
    ["facade-mobile.webp", 1280, 720, "80"],
  ])
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-i",
      facade,
      "-vf",
      `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}`,
      "-c:v",
      "libwebp",
      "-quality",
      q,
      join(web, name),
    ]);

const digest = (f) =>
  createHash("sha256").update(readFileSync(f)).digest("hex");
const record = {
  generated: new Date().toISOString(),
  width,
  fps,
  duration: total,
  blend,
  segments: parts,
  files: Object.fromEntries(
    [
      "costruzione-av1.mp4",
      "costruzione.mp4",
      "costruzione-mobile-av1.mp4",
      "costruzione-mobile.mp4",
      "poster-start.webp",
      "poster-end.webp",
      "facade.webp",
      "facade-mobile.webp",
    ]
      .filter((f) => existsSync(join(web, f)))
      .map((f) => [f, digest(join(web, f))]),
  ),
};
writeFileSync(join(root, "film.json"), JSON.stringify(record, null, 2));
console.log(`${files.length} clips → ${total.toFixed(2)} s, ${film}`);
