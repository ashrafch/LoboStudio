import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const before = process.argv.includes("--before");
const label = before ? "before" : (process.env.RAINALDI_PASS ?? "after");
const out = join("assets/3d-building/processed/home/v71", label);
const base = process.env.RAINALDI_QA_URL ?? "http://127.0.0.1:3080";
const url = base + "/?heroDebug=1";
const points = [0, 0.1, 0.2, 0.4, 0.6, 0.82, 1];
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
await mkdir(out, { recursive: true });
const results = [];

function observe() {
  const samples = [],
    messages = [],
    tasks = [],
    gpu = {};
  const stamp = () => Math.round(performance.now());
  window.rainaldiTrace = { samples, messages, tasks, gpu };
  new PerformanceObserver((list) =>
    tasks.push(
      ...list
        .getEntries()
        .map((e) => [Math.round(e.startTime), Math.round(e.duration)]),
    ),
  ).observe({ type: "longtask", buffered: true });
  if (window !== top) {
    for (const name of [
      "compileShader",
      "linkProgram",
      "texImage2D",
      "texSubImage2D",
      "bufferData",
      "drawElements",
      "getProgramParameter",
    ]) {
      const original = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function (...args) {
        const start = performance.now();
        const result = original.apply(this, args);
        const elapsed = performance.now() - start;
        const stats = (gpu[name] ??= { count: 0, ms: 0, max: 0 });
        stats.count++;
        stats.ms += elapsed;
        stats.max = Math.max(stats.max, elapsed);
        return result;
      };
    }
    return;
  }
  window.addEventListener("message", (e) => {
    if (e.data?.channel === "rainaldi")
      messages.push([stamp(), e.data.type, e.data.progress, e.data.phase]);
  });
  window.addEventListener(
    "wheel",
    () => {
      if (!window.rainaldiTrace.input) {
        window.rainaldiTrace.input = stamp();
        requestAnimationFrame(
          () => (window.rainaldiTrace.inputFrame = stamp()),
        );
      }
    },
    { passive: true },
  );
  function tick() {
    const h = document.querySelector("[data-mode=editorial]");
    if (h) {
      const rect = h.getBoundingClientRect(),
        bar = document.querySelector(".site-header").offsetHeight;
      const raw = Math.max(
        0,
        Math.min(1, (bar - rect.top) / (rect.height - innerHeight + bar)),
      );
      const image = h.querySelector("picture img"),
        frame = h.querySelector("iframe");
      const loader = h.querySelector("[data-architectural-loader]");
      const canvas = frame?.contentDocument?.querySelector("canvas");
      const draw = canvas?.dataset.rainaldiFrame;
      const state = draw && JSON.parse(draw);
      const active = h.querySelector(
        "[data-plate]:not([data-plate='0'])[aria-hidden='false']",
      );
      const strip = h.querySelector("[data-scroll-preview]");
      const row = h.querySelector("[data-scroll-preview-rows]");
      samples.push({
        t: stamp(),
        y: scrollY,
        raw,
        h: rect.height,
        chapter: active?.dataset.plate ?? "0",
        poster:
          image && getComputedStyle(image).visibility === "visible"
            ? +getComputedStyle(image).opacity
            : null,
        loader: loader && +getComputedStyle(loader).opacity,
        status: h.dataset.rainaldi,
        frame: frame && +getComputedStyle(frame).opacity,
        p: state?.progress,
        preview:
          strip && row && +getComputedStyle(row).opacity > 0
            ? [
                getComputedStyle(strip).transform,
                getComputedStyle(row).transform,
              ]
            : null,
        groups: state?.groups.filter((g) => g.visible).length,
      });
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

async function move(page, p) {
  await page.evaluate((p) => {
    const r = document.querySelector("[data-rainaldi]").getBoundingClientRect(),
      bar = document.querySelector(".site-header").offsetHeight;
    scrollTo({
      top: r.top + scrollY - bar + p * (r.height - innerHeight + bar),
      behavior: "instant",
    });
  }, p);
}
async function state(page) {
  return page
    .frameLocator("[data-rainaldi] iframe")
    .locator("canvas")
    .evaluate((el) => JSON.parse(el.dataset.rainaldiFrame));
}
async function at(page, p) {
  await move(page, p);
  await expect
    .poll(async () => Math.abs((await state(page)).progress - p))
    .toBeLessThan(0.003);
  return state(page);
}
async function ready(page) {
  await expect(page.locator("[data-rainaldi]")).toHaveAttribute(
    "data-rainaldi",
    "ready",
    { timeout: 60000 },
  );
}
async function trace(page) {
  const frame = page
    .frames()
    .find((f) => f.url().includes("/__rainaldi/frame.html"));
  const log = await page.evaluate(() => ({
    ...window.rainaldiTrace,
    marks: performance
      .getEntriesByType("mark")
      .map((e) => [e.name, e.startTime]),
    artwork: performance
      .getEntriesByType("resource")
      .filter(
        (e) => e.name.includes("/__rainaldi/") && e.name.endsWith(".webp"),
      )
      .map((e) => [new URL(e.name).pathname, e.responseEnd, e.transferSize]),
  }));
  if (frame)
    log.renderer = await frame.evaluate(() => ({
      ...window.rainaldiTrace,
      origin: performance.timeOrigin - parent.performance.timeOrigin,
      marks: performance
        .getEntriesByType("mark")
        .map((e) => [e.name, e.startTime]),
      resources: performance
        .getEntriesByType("resource")
        .filter((e) => /frame\.js|\.glb/.test(e.name))
        .map((e) => [
          new URL(e.name).pathname,
          e.startTime,
          e.responseEnd,
          e.transferSize,
        ]),
    }));
  return log;
}
async function scenario(
  name,
  { width = 1440, height = 900, throttle = false } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: width <= 800,
  });
  await context.addInitScript(observe);
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Performance.enable");
  await cdp.send("Network.setCacheDisabled", {
    cacheDisabled: name !== "warm",
  });
  if (throttle) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 60,
      downloadThroughput: 2_000_000,
      uploadThroughput: 1_000_000,
    });
  }
  try {
    const hero = page.locator("[data-rainaldi]");
    const dom = () => hero.waitFor({ state: "attached" });
    await page.goto(url, { waitUntil: "commit" });
    await dom();
    if (
      ["reload", "restored", "wait", "rewind", "warm", "return"].includes(name)
    ) {
      await ready(page);
      if (name === "restored") await at(page, 0.51);
      if (name === "return") {
        await page.goto(base + "/progetti");
        await page.goBack({ waitUntil: "commit" });
      } else if (name === "rewind") {
        await at(page, 0.6);
      } else {
        await page.reload({ waitUntil: "commit" });
      }
      await dom();
    }
    if (name === "wait") await ready(page);
    if (name === "rewind") await page.mouse.wheel(0, -250);
    else if (["fast", "mobile", "landscape"].includes(name)) {
      const delta = await hero.evaluate((node) => {
        const r = node.getBoundingClientRect(),
          top = document.querySelector(".site-header").offsetHeight;
        return Math.round(r.top - top + 0.51 * (r.height - innerHeight + top));
      });
      await page.mouse.wheel(0, delta);
    } else if (name !== "restored")
      await page.mouse.wheel(0, Math.round(height * 0.17));
    await ready(page);
    const first = await state(page);
    if (!before && ["fast", "mobile", "landscape", "restored"].includes(name))
      expect(first.progress, name).toBeCloseTo(0.51, 2);
    await page.waitForTimeout(100);
    const log = await trace(page);
    if (name === "fresh" || name === "mobile" || name === "landscape") {
      const scrollStart = await page.evaluate(() => performance.now());
      await move(page, 0);
      await page.evaluate(async () => {
        const el = document.querySelector("[data-rainaldi]"),
          r = el.getBoundingClientRect();
        const top = document.querySelector(".site-header").offsetHeight;
        const origin = r.top + scrollY - top,
          distance = r.height - innerHeight + top;
        let start;
        await new Promise((resolve) => {
          function step(time) {
            start ??= time;
            const p = Math.min(1, (time - start) / 5500);
            scrollTo({ top: origin + p * distance, behavior: "instant" });
            if (p < 1) requestAnimationFrame(step);
            else resolve();
          }
          requestAnimationFrame(step);
        });
      });
      const afterScroll = await trace(page);
      const intervals = afterScroll.samples
        .filter((s) => s.t >= scrollStart)
        .map((s) => s.t)
        .map((stamp, i, all) => stamp - all[i - 1])
        .slice(1)
        .sort((a, b) => a - b);
      log.steady = {
        p95: intervals[Math.floor(intervals.length * 0.95)],
        max: intervals.at(-1),
        tasks: afterScroll.tasks.filter(([start]) => start >= scrollStart),
        lateGpu: Object.fromEntries(
          Object.entries(afterScroll.renderer.gpu).map(([name, value]) => [
            name,
            {
              count: value.count - (log.renderer.gpu[name]?.count ?? 0),
              duration: value.ms - (log.renderer.gpu[name]?.ms ?? 0),
            },
          ]),
        ),
      };
    }
    const blanks = log.samples.filter(
      (s) =>
        s.status === "loading" &&
        s.raw > 0.035 &&
        !s.poster &&
        !s.loader &&
        !s.frame,
    );
    if (!before) expect(blanks).toHaveLength(0);
    const metrics = (await cdp.send("Performance.getMetrics")).metrics.filter(
      (e) =>
        /LayoutCount|LayoutDuration|RecalcStyle|ScriptDuration/.test(e.name),
    );
    results.push({
      name,
      width,
      height,
      throttle,
      first,
      errors,
      blanks: blanks.length,
      metrics,
      ...log,
    });
    expect(errors).toEqual([]);
    console.log(
      name,
      width,
      log.messages.filter((m) => m[1] === "ready").at(-1),
      "blank samples",
      blanks.length,
    );
  } finally {
    await context.close();
  }
}

async function film(name, cinematic = false) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: out, size: { width: 1280, height: 800 } },
  });
  await context.addInitScript(() => {
    if (window !== top) return;
    const log = (window.rainaldiFilm = { positions: [] });
    window.addEventListener("wheel", () => (log.input ??= performance.now()), {
      passive: true,
    });
    window.addEventListener(
      "scroll",
      () => log.positions.push([performance.now(), scrollY]),
      { passive: true },
    );
    window.addEventListener("message", (e) => {
      if (e.data?.channel === "rainaldi" && e.data.type === "ready")
        log.firstReady ??= performance.now();
    });
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await page.goto(base, { waitUntil: "commit" });
  if (cinematic) {
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
  } else {
    // The first input in this context occurs immediately after the cold reload.
    await page.locator("[data-rainaldi]").waitFor({ state: "attached" });
    await page.reload({ waitUntil: "commit" });
    await page.locator("[data-rainaldi]").waitFor({ state: "attached" });
  }
  const distance = await page.evaluate(() => {
    const h = document.querySelector("[data-rainaldi]");
    return (
      h.offsetHeight -
      innerHeight +
      document.querySelector(".site-header").offsetHeight
    );
  });
  const start = Date.now();
  const sweep = async (direction) => {
    for (let n = 0; n < Math.ceil(distance / 18); n++) {
      await page.mouse.wheel(0, direction * 18);
      await page.waitForTimeout(54);
    }
  };
  await sweep(1);
  const forwardMs = Date.now() - start;
  await ready(page);
  await page.waitForTimeout(300);
  if (cinematic) {
    await sweep(-1);
    await page.waitForTimeout(450);
  }
  const log = await page.evaluate(() => window.rainaldiFilm);
  const firstReady = log.firstReady;
  if (!cinematic) expect(log.input).toBeLessThan(firstReady);
  expect(Math.max(...log.positions.map(([, y]) => y))).toBeGreaterThanOrEqual(
    distance - 2,
  );
  if (cinematic) expect(log.positions.at(-1)[1]).toBeLessThanOrEqual(2);
  results.push({
    film: name,
    distance,
    ms: Date.now() - start,
    forwardMs,
    input: log.input,
    firstReady,
    positions: log.positions,
  });
  const video = page.video();
  await context.close();
  await rename(await video.path(), join(out, name + ".webm"));
}
async function plates() {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const poses = new Map();
  const strip = {
    style:
      "[data-mode=editorial] figure ~ div,[data-mode=editorial] nav,.preview-note{visibility:hidden!important}",
  };
  const artwork = async () =>
    sharp(await page.screenshot(strip))
      .extract({ left: 340, top: 255, width: 780, height: 410 })
      .resize(160, 90)
      .removeAlpha()
      .raw()
      .toBuffer();
  const previews = new Map();
  if (!before) {
    const gate = Promise.withResolvers();
    await page.route("**/construction.glb", async (route) => {
      await gate.promise;
      await route.continue();
    });
    await page.goto(url, { waitUntil: "commit" });
    await page.locator("[data-mode=editorial]").waitFor({ state: "attached" });
    const loader = page.locator("[data-architectural-loader]");
    const hasLoader = (await loader.count()) > 0;
    const stripElement = page.locator("[data-scroll-preview]");
    if (!hasLoader)
      await stripElement.evaluate(async (el) => {
        const image = new Image();
        image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
        await image.decode();
      });
    for (const p of points) {
      await move(page, p);
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      await page.screenshot({
        path: join(out, "cold-" + Math.round(100 * p) + ".jpg"),
      });
      if (hasLoader) await expect(loader).toBeVisible();
      else previews.set(p, await artwork());
    }
    gate.resolve();
    await ready(page);
    await expect(loader).toHaveCount(0);
    await page.unroute("**/construction.glb");
  }
  for (const pass of ["first", "reverse", "second"]) {
    if (pass !== "reverse") {
      await page.goto(url, { waitUntil: "commit" });
      await page.locator("[data-rainaldi]").waitFor({ state: "attached" });
      await page.mouse.wheel(0, 1);
      await ready(page);
    }
    for (const p of pass === "reverse" ? [...points].reverse() : points) {
      const current = await at(page, p);
      const labels = await page
        .locator("[data-plate]")
        .evaluateAll((nodes) => nodes.map((n) => +getComputedStyle(n).opacity));
      expect(labels.filter((v) => v > 0.1).length).toBeLessThanOrEqual(1);
      const path = join(out, pass + "-" + Math.round(100 * p) + ".jpg");
      await page.screenshot({ path });
      const pixels = await artwork();
      const visible = current.groups.filter((g) => g.visible).length;
      expect(visible).toBe([2, 4, 6, 10, 15, 18, 18][points.indexOf(p)]);
      if (pass === "first") {
        poses.set(p, { current, pixels });
        if (previews.has(p)) {
          const reference = previews.get(p);
          const mae =
            pixels.reduce(
              (sum, value, i) => sum + Math.abs(value - reference[i]),
              0,
            ) / pixels.length;
          results.push({ plate: p, groups: visible, previewRgbError: mae });
          expect(mae, "anteprima privata al " + p).toBeLessThan(11);
        }
      } else {
        expect(current).toEqual(poses.get(p).current);
        const ref = poses.get(p).pixels;
        const mae =
          pixels.reduce((s, v, i) => s + Math.abs(v - ref[i]), 0) / ref.length;
        expect(mae).toBeLessThan(2);
      }
    }
  }
  await page.close();
}
try {
  if (!process.argv.includes("--videos")) {
    for (const name of [
      "fresh",
      "reload",
      "wait",
      "restored",
      "fast",
      "rewind",
      "return",
      "warm",
      "fresh",
      "reload",
    ])
      await scenario(name);
    await scenario("fast", { throttle: true });
    await scenario("mobile", { width: 375, height: 812 });
    await scenario("landscape", { width: 667, height: 320 });
    await plates();
  }
  await film("primo-scroll");
  await film("cinematica", true);
} finally {
  await writeFile(join(out, "trace.json"), JSON.stringify(results, null, 2));
  await browser.close();
}
