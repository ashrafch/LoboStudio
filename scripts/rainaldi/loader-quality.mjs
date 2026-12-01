import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
const baseline = process.argv.includes("--before");
const label = process.env.RAINALDI_QA_LABEL ?? (baseline ? "before" : "after");
const out = join("assets/3d-building/processed/home/v73", label);
const blur = process.argv.includes("--blur");
const selection = process.env.RAINALDI_QA_CASES?.split(",");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const base = process.env.RAINALDI_QA_URL ?? "http://127.0.0.1:3080";
const stats = [];
const heroSelector = "[data-mode=editorial]";
function instrumentation() {
  if (window !== top) return;
  const sample = (window.rainaldiQa = {
    ready: 0,
    clear: 0,
    phases: [],
    frames: [],
    tasks: [],
    shifts: [],
    scroll: [],
  });
  new PerformanceObserver((l) =>
    sample.tasks.push(...l.getEntries().map((e) => [e.startTime, e.duration])),
  ).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) =>
    sample.shifts.push(
      ...l
        .getEntries()
        .filter((e) => !e.hadRecentInput)
        .map((e) => [e.startTime, e.value]),
    ),
  ).observe({ type: "layout-shift", buffered: true });
  addEventListener("message", (e) => {
    if (e.data?.channel !== "rainaldi") return;
    sample.phases.push([performance.now(), e.data.type]);
    if (e.data.type === "ready") sample.ready = performance.now();
  });
  function tick(t) {
    sample.frames.push(t);
    if (
      sample.ready &&
      !sample.clear &&
      !document.querySelector("[data-architectural-loader]")
    )
      sample.clear = performance.now();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  addEventListener(
    "scroll",
    () => sample.scroll.push([performance.now(), scrollY]),
    { passive: true },
  );
}
async function inspect(page) {
  return page.locator(heroSelector).evaluate((el) => {
    const f = el.querySelector("iframe"),
      c = f?.contentDocument?.querySelector("canvas");
    const strip = el.querySelector("[data-scroll-preview]");
    const row = el.querySelector("[data-scroll-preview-rows]");
    return {
      t: performance.now(),
      state: el.dataset.rainaldi,
      scroll: scrollY,
      loader:
        el.querySelector("[data-architectural-loader]")?.textContent ?? null,
      backdrop:
        el.querySelector("[data-architectural-loader]") &&
        getComputedStyle(el.querySelector("[data-architectural-loader]"))
          .backdropFilter,
      poster: el.querySelector("picture img")?.currentSrc,
      strip: strip
        ? [
            getComputedStyle(strip).backgroundImage,
            +getComputedStyle(row).opacity,
          ]
        : null,
      frame: f ? Number(getComputedStyle(f).opacity) : null,
      canvas: c ? [c.width, c.height, c.clientWidth, c.clientHeight] : null,
      dpr: devicePixelRatio,
      draw: c?.dataset.rainaldiFrame
        ? JSON.parse(c.dataset.rainaldiFrame)
        : null,
    };
  });
}
async function move(page, p) {
  await page.locator(heroSelector).evaluate((el, p) => {
    const r = el.getBoundingClientRect(),
      top = document.querySelector(".site-header").offsetHeight;
    scrollTo({
      top: r.top + scrollY - top + p * (r.height - innerHeight + top),
      behavior: "instant",
    });
  }, p);
}
const screenshot = (page, name) =>
  page.screenshot({ path: join(out, name + ".png") });
const cases = [
  ["cold-immediate", 1440, 900],
  ["cold-wait", 1440, 900],
  ["warm-reload", 1440, 900],
  ["mid-reload", 1440, 900],
  ["slow-glb", 1440, 900],
  ["mobile", 375, 812],
  ["landscape", 667, 320],
  ["throttled", 1440, 900],
];
try {
  for (const [name, width, height] of cases) {
    if (selection && !selection.includes(name)) continue;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: width === 375 ? 2 : 1,
      hasTouch: width < 800,
    });
    await context.addInitScript(instrumentation);
    if (blur)
      await context.addInitScript(() => {
        if (window !== top) return;
        addEventListener(
          "DOMContentLoaded",
          () => {
            const style = document.createElement("style");
            style.textContent =
              "[data-architectural-loader] { backdrop-filter: blur(6px) }";
            document.head.append(style);
          },
          { once: true },
        );
      });
    const page = await context.newPage(),
      cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", {
      cacheDisabled: name !== "warm-reload",
    });
    if (name === "throttled") {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 60,
        downloadThroughput: 2_000_000,
        uploadThroughput: 1_000_000,
      });
    }
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    const hero = page.locator(heroSelector),
      ready = () =>
        expect(hero).toHaveAttribute("data-rainaldi", "ready", {
          timeout: 55000,
        });
    const gate = Promise.withResolvers();
    if (name === "slow-glb")
      await page.route("**/construction.glb", async (route) => {
        await gate.promise;
        await route.continue();
      });
    const url = base + "/?heroDebug=1";
    await page.goto(url, { waitUntil: "commit" });
    if (name === "warm-reload" || name === "mid-reload") {
      await ready();
      await expect(hero.locator("[data-architectural-loader]")).toHaveCount(0);
      if (name === "mid-reload") await move(page, 0.4);
      await page.reload({ waitUntil: "commit" });
    }
    await expect
      .poll(() => hero.evaluate((el) => el.offsetHeight > innerHeight))
      .toBe(true);
    if (name === "cold-wait") await ready();
    if (name === "slow-glb") await move(page, 0.4);
    else if (name !== "mid-reload")
      await page.mouse.wheel(0, Math.round(height * 0.52));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    if (name === "cold-wait")
      await expect
        .poll(async () => (await inspect(page)).draw?.progress ?? 0)
        .toBeGreaterThan(0.1);
    if (name === "slow-glb") {
      await expect(hero).toHaveAttribute("data-rainaldi", "loading");
      if (baseline) {
        const strip = hero.locator("[data-scroll-preview]");
        await strip.evaluate(async (el) => {
          const img = new Image();
          img.src = getComputedStyle(el).backgroundImage.slice(5, -2);
          await img.decode();
        });
      }
      await screenshot(page, "slow-glb-intermediate");
    }
    const during = await inspect(page);
    gate.resolve();
    await ready();
    const first = await inspect(page);
    if (name === "slow-glb" || name === "mid-reload") {
      expect(first.draw.progress).toBeCloseTo(0.4, 2);
      expect(first.draw.groups.filter((group) => group.visible)).toHaveLength(
        10,
      );
    }
    await expect(hero.locator("[data-architectural-loader]")).toHaveCount(0);
    await screenshot(page, name + "-first");
    const settled = await inspect(page);
    const firstCrop = await sharp(await page.screenshot())
      .resize(160, 100)
      .removeAlpha()
      .raw()
      .toBuffer();
    await move(page, 0.82);
    await expect
      .poll(
        async () =>
          (await inspect(page)).draw?.groups.filter((g) => g.visible).length,
      )
      .toBe(18);
    await page.evaluate(
      (y) => scrollTo({ top: y, behavior: "instant" }),
      first.scroll,
    );
    await expect
      .poll(async () => (await inspect(page)).draw?.progress)
      .toBe(first.draw?.progress);
    const later = await inspect(page);
    const laterCrop = await sharp(await page.screenshot())
      .resize(160, 100)
      .removeAlpha()
      .raw()
      .toBuffer();
    const rgb =
      firstCrop.reduce((s, v, i) => s + Math.abs(v - laterCrop[i]), 0) /
      firstCrop.length;
    expect(first.canvas).toEqual(later.canvas);
    expect(rgb).toBeLessThan(2);
    const activeScroll =
      name === "throttled"
        ? null
        : await page.evaluate(async () => {
            const el = document.querySelector("[data-mode=editorial]"),
              r = el.getBoundingClientRect();
            const top = document.querySelector(".site-header").offsetHeight;
            const origin = r.top + scrollY - top,
              distance = r.height - innerHeight + top;
            const frames = [];
            let start;
            await new Promise((resolve) => {
              function step(t) {
                start ??= t;
                frames.push(t);
                const progress = Math.min(1, (t - start) / 5500);
                scrollTo({
                  top: origin + progress * distance,
                  behavior: "instant",
                });
                if (progress === 1) resolve();
                else requestAnimationFrame(step);
              }
              requestAnimationFrame(step);
            });
            const intervals = frames
              .slice(1)
              .map((t, i) => t - frames[i])
              .sort((a, b) => a - b);
            return {
              p95: intervals[Math.floor(intervals.length * 0.95)],
              max: intervals.at(-1),
              start,
            };
          });
    const perf = await page.evaluate(() => ({
      ...window.rainaldiQa,
      resources: performance
        .getEntriesByType("resource")
        .filter(
          (e) => e.name.includes("/__rainaldi/") || e.name.includes("/brand/"),
        )
        .map((e) => [new URL(e.name).pathname, e.transferSize, e.responseEnd]),
    }));
    const renderer = await page
      .locator(heroSelector + " iframe")
      .contentFrame()
      .locator("canvas")
      .evaluate(() => ({
        origin: performance.timeOrigin - parent.performance.timeOrigin,
        marks: performance
          .getEntriesByType("mark")
          .map((e) => [e.name, e.startTime]),
      }));
    await screenshot(page, name + "-return");
    stats.push({
      name,
      width,
      height,
      errors,
      during,
      first,
      settled,
      later,
      rgb,
      activeScroll,
      renderer,
      perf,
    });
    console.log(
      name,
      during.state,
      during.loader ?? during.strip,
      Math.round(perf.ready),
      first.canvas,
      later.canvas,
      rgb.toFixed(2),
    );
    expect(errors).toEqual([]);
    await context.close();
  }
} finally {
  await writeFile(join(out, "quality.json"), JSON.stringify(stats, null, 2));
  await browser.close();
}
