import { chromium, expect } from "@playwright/test";
import { rename } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";
const out = resolve("assets/3d-building/processed/cinematic"),
  url = "http://127.0.0.1:3090/cinematic/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mode of ["reduced", "no-webgl", "broken-model", "context-loss"]) {
    const ctx = await browser.newContext({
      reducedMotion: mode === "reduced" ? "reduce" : "no-preference",
    });
    const page = await ctx.newPage();
    let requests = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/model.glb")) requests++;
    });
    if (mode === "no-webgl")
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type.startsWith("webgl")
            ? null
            : original.call(this, type, ...args);
        };
      });
    if (mode === "broken-model")
      await page.route("**/model.glb", (r) => r.abort());
    await page.goto(url);
    if (mode === "context-loss") {
      await expect(page.locator(".sequence")).toHaveAttribute(
        "data-ready",
        "yes",
      );
      await page.evaluate(() =>
        document
          .querySelector("canvas")
          .getContext("webgl2")
          .getExtension("WEBGL_lose_context")
          .loseContext(),
      );
    }
    await expect(page.locator(".sequence")).toHaveAttribute(
      "data-ready",
      "static",
    );
    await expect(page.locator(".transcript li")).toHaveCount(4);
    await page.waitForFunction(
      () => document.querySelector("img.cover")?.naturalWidth > 0,
    );
    if (mode === "reduced") expect(requests).toBe(0);
    await page.getByRole("link", { name: "Leggi la scheda" }).click();
    await expect(
      page.getByRole("link", { name: "Apri la vista libera" }),
    ).toBeInViewport();
    await ctx.close();
    console.log("OK", mode);
  }
  if (process.argv.includes("--record")) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: out, size: { width: 1280, height: 800 } },
    });
    const page = await ctx.newPage();
    const video = page.video();
    await page.goto(url);
    await expect(page.locator(".sequence")).toHaveAttribute(
      "data-ready",
      "yes",
    );
    await page.waitForTimeout(650);
    await page.evaluate(async () => {
      const len =
        document.querySelector(".sequence").offsetHeight - innerHeight;
      const travel = (from, to, ms) =>
        new Promise((done) => {
          const start = performance.now();
          function frame(now) {
            const t = Math.min(1, (now - start) / ms),
              e = t * t * (3 - 2 * t);
            scrollTo(0, Math.max(0, from + (to - from) * e) * len);
            if (t < 1) requestAnimationFrame(frame);
            else done();
          }
          requestAnimationFrame(frame);
        });
      await travel(0, 1.12, 9300);
      await new Promise((done) => setTimeout(done, 650));
      await travel(1.12, 0, 6100);
    });
    await page.waitForTimeout(450);
    await ctx.close();
    await rename(await video.path(), join(out, "rainaldi-scroll.webm"));
    console.log("Video salvato");
  }
  const imgs = await Promise.all(
    [0, 25, 50, 75, 100].map(async (n, i) => ({
      input: await sharp(join(out, "1440-" + n + ".png"))
        .resize(600, 375)
        .png()
        .toBuffer(),
      left: (i % 3) * 600,
      top: Math.floor(i / 3) * 375,
    })),
  );
  await sharp({
    create: { width: 1800, height: 750, channels: 3, background: "#eeede5" },
  })
    .composite(imgs)
    .png()
    .toFile(join(out, "storyboard.png"));
} finally {
  await browser.close();
}
