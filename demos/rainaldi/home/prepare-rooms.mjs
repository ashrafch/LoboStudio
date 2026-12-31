// Pack the 360° room views for the web: node home/prepare-rooms.mjs [P1 P3-A …]
// Input: floors/panos/*.png from scripts/rainaldi/room-panos.py
import sharp from "sharp";
import { mkdir, readdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const dir = new URL(
  "../../../assets/3d-building/processed/floors/",
  import.meta.url,
);
const path = (name) => fileURLToPath(new URL(name, dir));
await mkdir(path("web/rooms"), { recursive: true });
const wanted = process.argv.slice(2);
const files = (await readdir(path("panos"))).filter(
  (file) =>
    file.endsWith(".png") &&
    (!wanted.length || wanted.some((name) => file.startsWith(name))),
);
let total = 0;
for (const file of files) {
  const name = file.slice(0, -4);
  for (const [suffix, width, quality] of [
    ["", 4096, 91],
    ["-2k", 2048, 86],
  ]) {
    const out = path(`web/rooms/${name}${suffix}.webp`);
    await sharp(path("panos/" + file))
      .resize(width, width / 2, { kernel: "lanczos3" })
      // Walls read white, not ivory, next to the page.
      .linear([1.06, 1.075, 1.115], [0, 0, 0])
      .sharpen({ sigma: 0.7, m1: 0.4, m2: 1.2 })
      .webp({ quality, smartSubsample: true })
      .toFile(out);
    const { size } = await stat(out);
    total += size;
    console.log(name + suffix, Math.round(size / 1e3), "KB");
  }
}
console.log(files.length, "rooms,", (total / 1e6).toFixed(1), "MB");
