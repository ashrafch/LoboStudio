import { chromium, expect } from "@playwright/test";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import sharp from "sharp";
const base = "http://127.0.0.1:3080";
const out = "assets/3d-building/processed/home/v73";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
await mkdir(out, { recursive: true });
const evidence = {};

async function reviewPlates() {
  const tiles = [];
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
    [667, 320],
    [768, 1024],
    [1920, 1080],
  ]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    await page.route("**/__rainaldi/frame.html?**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Fixture di caricamento</title>",
      }),
    );
    await page.goto(base);
    const loader = page.locator("[data-architectural-loader]");
    await expect(loader).toBeVisible();
    expect(await loader.boundingBox()).toEqual({ x: 0, y: 0, width, height });
    const mark = await loader.locator("svg").first().boundingBox();
    expect(mark.x + mark.width / 2).toBeCloseTo(width / 2, 0);
    expect(mark.y + mark.height / 2).toBeCloseTo(height / 2, 0);
    expect(mark.width / mark.height).toBeCloseTo(62 / 96, 2);
    const status = await loader.getByRole("status").boundingBox();
    expect(status.y + status.height).toBeLessThan(height);
    const frame = await page
      .locator("[data-mode=editorial] iframe")
      .elementHandle();
    const child = await frame.contentFrame();
    await child.waitForURL(/\/__rainaldi\/frame\.html/);
    const phases =
      width === 1440
        ? [
            "startup",
            "listening",
            "model-downloaded",
            "scene-initialized",
            "pipeline-ready",
          ]
        : ["model-downloaded"];
    for (const phase of phases) {
      if (phase !== "startup")
        await child.evaluate((phase) => {
          const revision = new URLSearchParams(location.search).get("rev");
          const send = (type) =>
            parent.postMessage(
              { channel: "rainaldi", revision, mode: "editorial", type },
              location.origin,
            );
          send("listening");
          send(phase);
          // Delivery in a different order must leave the later milestone in place.
          if (phase === "pipeline-ready") send("model-downloaded");
        }, phase);
      await expect(loader).toHaveAttribute("data-phase", phase);
      await page.waitForTimeout(210);
      if (phase === "pipeline-ready") {
        const cutoff = await loader
          .locator("svg")
          .last()
          .evaluate((svg) =>
            Number(
              getComputedStyle(svg).clipPath.match(/inset\(([\d.]+)/)?.[1],
            ),
          );
        expect(cutoff).toBeGreaterThan((7.34 / 96) * 100);
      }
      const screen = await page.screenshot({
        path: join(out, `loader-${width}-${phase}.png`),
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (width === 1440)
        tiles.push(
          await sharp(screen)
            .extract({ left: 570, top: 300, width: 300, height: 365 })
            .resize(240, 292)
            .png()
            .toBuffer(),
        );
    }
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(axe.violations).toEqual([]);
    await context.close();
  }
  await sharp({
    create: { width: 1200, height: 292, channels: 3, background: "#f6f3ea" },
  })
    .composite(tiles.map((input, i) => ({ input, left: 240 * i, top: 0 })))
    .jpeg({ quality: 90 })
    .toFile(join(out, "avanzamento-logo.jpg"));
  const explorer = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const glb = Promise.withResolvers();
  await explorer.route("**/construction.glb", async (route) => {
    await glb.promise;
    await route.continue();
  });
  await explorer.goto(base + "/esplora/rainaldi");
  await explorer.getByRole("button", { name: "Avvia il modello 3D" }).click();
  const viewer = explorer.locator("[data-viewer]");
  const veil = viewer.locator("[data-architectural-loader]");
  await expect(veil).toHaveAttribute("data-phase", "listening");
  expect(await veil.boundingBox()).toEqual({
    x: 0,
    y: 0,
    width: 1440,
    height: 900,
  });
  await explorer.screenshot({ path: join(out, "explorer-fullscreen.png") });
  glb.resolve();
  await expect(viewer).toHaveAttribute("data-viewer", "ready", {
    timeout: 35000,
  });
  await expect(veil).toHaveCount(0);
  await explorer.close();
}
async function record(name, throttled) {
  const viewport = { width: 1280, height: 800 };
  const context = await browser.newContext({
    viewport,
    recordVideo: { dir: out, size: viewport },
  });
  await context.addInitScript(() => {
    if (window !== top) return;
    const run = (window.loaderFilm = { phases: [], scroll: [] });
    addEventListener("message", (e) => {
      if (e.data?.channel === "rainaldi")
        run.phases.push([performance.now(), e.data.type, scrollY]);
    });
    addEventListener(
      "scroll",
      () => run.scroll.push([performance.now(), scrollY]),
      { passive: true },
    );
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (throttled) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 3 });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 90,
      downloadThroughput: 1_300_000,
      uploadThroughput: 1_000_000,
    });
  }
  const hero = page.locator("[data-mode=editorial]");
  const gate = Promise.withResolvers();
  if (throttled)
    await page.route("**/construction.glb", async (route) => {
      await gate.promise;
      await route.continue();
    });
  await page.goto(base + "/?heroDebug=1", { waitUntil: "commit" });
  await expect
    .poll(() => hero.evaluate((el) => el.offsetHeight > innerHeight))
    .toBe(true);
  const distance = await hero.evaluate(
    (el) =>
      el.offsetHeight -
      innerHeight +
      document.querySelector(".site-header").offsetHeight,
  );
  const gesture = (delta) =>
    cdp.send("Input.synthesizeScrollGesture", {
      x: 640,
      y: 425,
      yDistance: delta,
      speed: 300,
      gestureSourceType: "mouse",
      preventFling: true,
    });
  await gesture(-Math.round(distance * 0.4));
  if (throttled) {
    await expect(hero.locator("[data-architectural-loader]")).toBeVisible();
    await page.screenshot({ path: join(out, "glb-ritardato-40.png") });
  }
  gate.resolve();
  await expect(hero).toHaveAttribute("data-rainaldi", "ready", {
    timeout: 55000,
  });
  await expect(hero.locator("[data-architectural-loader]")).toHaveCount(0);
  const canvas = hero.locator("iframe").contentFrame().locator("canvas");
  const sample = await canvas.evaluate((c) =>
    JSON.parse(c.dataset.rainaldiFrame),
  );
  expect(sample.groups.filter((g) => g.visible)).toHaveLength(10);
  if (!throttled)
    await page.screenshot({ path: join(out, "frame-nitido.png") });
  if (throttled) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await gesture(-Math.round(distance * 0.6));
  await gesture(distance);
  const log = await page.evaluate(() => window.loaderFilm);
  const firstReady = log.phases.find(([, phase]) => phase === "ready");
  expect(log.scroll[0][0]).toBeLessThan(firstReady[0]);
  expect(log.scroll.at(-1)[1]).toBeLessThan(3);
  evidence[name] = { ...log, distance, throttled, firstReady };
  const video = page.video();
  await context.close();
  await rename(await video.path(), join(out, name + ".webm"));
}
try {
  if (!process.argv.includes("--videos")) await reviewPlates();
  if (!process.argv.includes("--plates")) {
    await record("primo-caricamento", false);
    await record("transizione", true);
  }
} finally {
  if (Object.keys(evidence).length)
    await writeFile(join(out, "video.json"), JSON.stringify(evidence, null, 2));
  await browser.close();
}
