import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve, extname } from "node:path";
const require = createRequire(import.meta.url);
const sharp = require("sharp");
const dir = resolve("assets/3d-building");
const images = JSON.parse(
  readFileSync(resolve(dir, "processed/embedded.json")),
);
for (const image of images.filter((x) =>
  x.assignments.some(([, c]) => /Displacement|Bump/.test(c[0])),
)) {
  const {
    data,
    info: { width, height },
  } = await sharp(resolve(dir, "textures", image.sha256 + extname(image.file)))
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = Buffer.alloc(width * height * 3);
  const at = (x, y) =>
    data[((y + height) % height) * width + ((x + width) % width)] / 255;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const dx = at(x - 1, y) - at(x + 1, y),
        dy = at(x, y + 1) - at(x, y - 1);
      const length = Math.hypot(dx, dy, 1);
      [dx, dy, 1].forEach((v, c) => {
        pixels[3 * (y * width + x) + c] = Math.round(127.5 * (1 + v / length));
      });
    }
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .png()
    .toFile(resolve(dir, "processed", image.sha256 + ".normal.png"));
}
