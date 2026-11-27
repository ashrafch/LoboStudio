import sharp from "sharp";
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { createReadStream, existsSync } from "node:fs";
import { stat, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
const dir = resolve("assets/3d-building/processed"),
  mode = process.argv[2] ?? "web";
if (!["reference", "selection", "web"].includes(mode))
  throw Error("Unknown variant");
const sources = {
  "/": [resolve("demos/rainaldi/dist/index.html"), "text/html; charset=utf-8"],
  "/viewer.js": [
    resolve("demos/rainaldi/dist/viewer.js"),
    "application/javascript",
  ],
  "/model.glb": [join(dir, "rainaldi-" + mode + ".glb"), "model/gltf-binary"],
};
let server;
let url = "http://127.0.0.1:3090";
if (mode !== "web" || process.argv.includes("--local-file")) {
  server = createServer(async (req, res) => {
    const src = sources[req.url];
    if (!src) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": src[1],
      "Content-Length": (await stat(src[0])).size,
    });
    createReadStream(src[0]).pipe(res);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  url = "http://127.0.0.1:" + server.address().port;
}
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({
  executablePath: existsSync(chrome) ? chrome : undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("404"))
      errors.push(m.text());
  });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForFunction(
    () => window.rainaldiMetrics?.triangles > 0,
    null,
    { timeout: 180000 },
  );
  const metrics = await page.evaluate(() => window.rainaldiMetrics);
  if (mode !== "web")
    await page.screenshot({ path: join(dir, mode + "-insieme.png") });
  if (mode === "web") {
    for (const [i, name] of [
      "Insieme",
      "Facciata",
      "Laterale",
      "Dettaglio",
    ].entries()) {
      await page.getByRole("button", { name }).click();
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      if (i === 0) {
        const frame = await page
          .locator("canvas")
          .screenshot({ path: join(dir, "poster.png") });
        if (process.argv.includes("--local-file"))
          await sharp(frame)
            .webp({ quality: 88 })
            .toFile(join(dir, "rainaldi-poster.webp"));
      }
      await page.screenshot({
        path: join(dir, "0" + (i + 1) + "-" + name.toLowerCase() + ".png"),
      });
    }
    await page.getByRole("button", { name: "Insieme" }).click();
  }
  await page.mouse.move(800, 390);
  await page.mouse.down();
  const timings = [];
  for (let i = 0; i < 15; i++) {
    const start = performance.now();
    await page.mouse.move(800 + i * 4, 390);
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => {
            const gl = document.querySelector("canvas").getContext("webgl2");
            gl.finish();
            done();
          }),
        ),
    );
    timings.push(performance.now() - start);
  }
  await page.mouse.up();
  await page.mouse.wheel(0, -140);
  const perf = await page.evaluate(() => ({
    heap: performance.memory?.usedJSHeapSize,
    download: performance
      .getEntriesByType("resource")
      .find((x) => x.name.endsWith("/model.glb"))?.duration,
  }));
  const report = {
    mode,
    ...metrics,
    ...perf,
    orbitMedianMs: timings.sort((a, b) => a - b)[7],
    errors,
  };
  await writeFile(
    join(dir, mode + "-browser.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(report);
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
  server?.close();
}
