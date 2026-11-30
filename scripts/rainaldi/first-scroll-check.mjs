import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const before = process.argv.includes("--before");
const label = before ? "before" : (process.env.RAINALDI_PASS ?? "after");
const out = join("assets/3d-building/processed/home/v71", label);
const base = "http://127.0.0.1:3080";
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
  let lastY = -1;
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
      const canvas = frame?.contentDocument?.querySelector("canvas");
      const draw = canvas?.dataset.rainaldiFrame;
      const state = draw && JSON.parse(draw);
      samples.push({
        t: stamp(),
        y: scrollY,
        raw,
        h: rect.height,
        poster: image ? +getComputedStyle(image).opacity : null,
        status: h.dataset.rainaldi,
        frame: frame && +getComputedStyle(frame).opacity,
        p: state?.progress,
        groups: state?.groups.filter((g) => g.visible).length,
      });
      if (scrollY !== lastY) lastY = scrollY;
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
  { width = 1440, height = 900, throttle = false, video = false } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: width <= 800,
    ...(video
      ? { recordVideo: { dir: out, size: { width: 960, height: 600 } } }
      : {}),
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
    else if (["fast","mobile","landscape"].includes(name)) {
      const delta = await hero.evaluate(node => {
        const r = node.getBoundingClientRect(), top = document.querySelector(".site-header").offsetHeight;
        return Math.round(r.top - top + .51 * (r.height - innerHeight + top));
      });
      await page.mouse.wheel(0, delta);
    }
    else if (name !== "restored")
      await page.mouse.wheel(0, Math.round(height * 0.17));
    await ready(page);
    const first = await state(page);
    if (!before && ["fast", "mobile", "landscape", "restored"].includes(name))
      expect(first.progress, name).toBeCloseTo(0.51, 2);
    await page.waitForTimeout(100);
    const log = await trace(page);
    const blanks = log.samples.filter(
      (s) =>
        s.status === "loading" && s.raw > 0.035 && s.poster === 0 && !s.frame,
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

async function film(name, back = false) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: out, size: { width: 1280, height: 800 } },
  });
  await context.addInitScript(observe);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await page.goto(url, { waitUntil: "commit" });
  if (back) {
    await ready(page);
    await at(page, 1);
  } else {
    // Reload from the origin before any scroll. The film includes the actual reload.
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
  for (let n = 0; n < Math.ceil(distance / 18); n++) {
    await page.mouse.wheel(0, back ? -18 : 18);
    await page.waitForTimeout(54);
  }
  await ready(page);
  await page.waitForTimeout(300);
  const log = await trace(page);
  const firstReady = log.messages.find((m) => m[1] === "ready")?.[0];
  if (!back) expect(log.input).toBeLessThan(firstReady);
  results.push({
    film: name,
    distance,
    ms: Date.now() - start,
    input: log.input,
    firstReady,
    samples: log.samples,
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
      const pixels = await sharp(await page.screenshot(strip))
        .extract({ left: 340, top: 255, width: 780, height: 410 })
        .resize(160, 90)
        .removeAlpha()
        .raw()
        .toBuffer();
      const visible = current.groups.filter((g) => g.visible).length;
      expect(visible).toBe([2,4,6,10,15,18,18][points.indexOf(p)]);
      if (pass === "first") poses.set(p, { current, pixels });
      else {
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
  await film("primo-scroll");
  await film("inverso", true);
} finally {
  await writeFile(join(out, "trace.json"), JSON.stringify(results, null, 2));
  await browser.close();
}
