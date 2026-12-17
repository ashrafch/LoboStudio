// Assemble the approved VidoGrid clips into the scroll-scrubbed Home film.
// Run from the repository root:  node scripts/rainaldi/assemble-film.mjs
// Inputs:  assets/3d-building/processed/construction-film/clips/S1.mp4 … SN.mp4
//          (consecutive first+last frame clips: each one starts where the
//           previous ends, so the duplicate opening frame is dropped)
// Outputs: assets/3d-building/processed/construction-film/web/
//          costruzione.mp4  short-GOP H.264 so seeking on scroll stays responsive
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

const width = 1600; // intermediate master; variants are scaled below
const fps = 24;
const parts = [];
files.forEach((file, i) => {
  const out = join(tmp, `n${i}.mp4`);
  // Normalise size and rate; drop the first frame after the first clip,
  // because it repeats the previous clip's last frame.
  const trim = i === 0 ? "" : `trim=start_frame=1,setpts=PTS-STARTPTS,`;
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    join(clips, file),
    "-an",
    "-vf",
    `${trim}fps=${fps},scale=${width}:-2:flags=lanczos,format=yuv420p`,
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
const list = join(tmp, "list.txt");
writeFileSync(list, parts.map((_, i) => `file 'n${i}.mp4'`).join("\n"));
// Two variants share the timeline: desktop and a lighter one for phones.
// Scroll scrubbing needs far fewer frames than playback: 15 fps still gives
// a new frame every few pixels of scroll and halves the weight of a busy
// time-lapse. A one-second GOP keeps seeking responsive.
const webFps = Number(process.env.FILM_FPS ?? 15);
const variants = [
  ["costruzione.mp4", 1280, process.env.FILM_CRF ?? "34"],
  ["costruzione-mobile.mp4", 960, process.env.FILM_MOBILE_CRF ?? "35"],
];
for (const [name, size, crf] of variants)
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    list,
    "-vf",
    `fps=${webFps},scale=${size}:-2:flags=lanczos`,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    crf,
    "-g",
    String(webFps),
    "-bf",
    "0",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    join(web, name),
  ]);
const film = join(web, "costruzione.mp4");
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
  "-0.05",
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

const digest = (f) =>
  createHash("sha256").update(readFileSync(f)).digest("hex");
const record = {
  generated: new Date().toISOString(),
  width,
  fps,
  duration: total,
  segments: parts,
  files: Object.fromEntries(
    [
      "costruzione.mp4",
      "costruzione-mobile.mp4",
      "poster-start.webp",
      "poster-end.webp",
    ]
      .filter((f) => existsSync(join(web, f)))
      .map((f) => [f, digest(join(web, f))]),
  ),
};
writeFileSync(join(root, "film.json"), JSON.stringify(record, null, 2));
console.log(`${files.length} clips → ${total.toFixed(2)} s, ${film}`);
