import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

// Private web derivatives for the existing read-only poster mount.
const out = "assets/3d-building/processed/home/v6/posters/scroll-71";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height, name, tileWidth] of [
    [1440, 900, "desktop", 384],
    [375, 812, "portrait", 210],
    [667, 320, "landscape", 384],
    [768, 1024, "tablet", 300],
    [1920, 1080, "wide", 384],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto("http://127.0.0.1:3080/?heroDebug=1");
    const hero = page.locator("[data-mode=editorial]");
    await expect(hero).toHaveAttribute("data-rainaldi", "ready", {
      timeout: 45000,
    });
    await page.addStyleTag({
      content:
        "[data-mode=editorial] figure ~ *, .preview-note {visibility:hidden !important}",
    });
    const canvas = page
      .frameLocator("[data-rainaldi] iframe")
      .locator("canvas");
    const tiles = [];
    let tileHeight;
    for (let i = 0; i <= 40; i++) {
      const p = i / 40;
      await hero.evaluate((el, p) => {
        const r = el.getBoundingClientRect(),
          top = document.querySelector(".site-header").offsetHeight;
        scrollTo({
          top: r.top + scrollY - top + p * (r.height - innerHeight + top),
          behavior: "instant",
        });
      }, p);
      await expect
        .poll(
          () =>
            canvas.evaluate(
              (el) => JSON.parse(el.dataset.rainaldiFrame).progress,
            ),
          { intervals: [16] },
        )
        .toBeCloseTo(p, 2);
      const box = await hero.locator("figure").boundingBox();
      tileHeight = Math.round((tileWidth * box.height) / box.width);
      const screenshot = await page.screenshot();
      const tile = await sharp(screenshot)
        .extract({
          left: 0,
          top: Math.round(box.y),
          width: Math.round(box.width),
          height: Math.round(box.height),
        })
        .resize(tileWidth, tileHeight, { fit: "fill" })
        .png()
        .toBuffer();
      tiles.push({ input: tile, left: i * tileWidth, top: 0 });
    }
    await sharp({
      create: {
        width: tileWidth * 41,
        height: tileHeight,
        channels: 3,
        background: "#eee9dd",
      },
    })
      .composite(tiles)
      .webp({ quality: 69 })
      .toFile(join(out, name + ".webp"));
    console.log(name, tileWidth, tileHeight);
    await page.close();
  }
} finally {
  await browser.close();
}
