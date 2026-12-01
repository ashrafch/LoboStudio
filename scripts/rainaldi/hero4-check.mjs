import { chromium, expect } from "@playwright/test";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const editorial = process.argv.includes("--editorial");
const featureMode = editorial ? "editorial" : "immersive";
const archive =
  "assets/3d-building/processed/home/" + (editorial ? "v6" : "v5");
const root =
  process.env.RAINALDI_QA_OUT ??
  (editorial ? join(archive, "environment") : archive);
const base =
  process.env.RAINALDI_EDITORIAL_QA === "1"
    ? "http://127.0.0.1:3080/"
    : "http://127.0.0.1:3091/";
const shot = [0, 0.2, 0.4, 0.6, 0.82, 1];
const sizes = [
  [1440, 900],
  [375, 812],
  [667, 320],
  [768, 1024],
  [1920, 1080],
];
const profiles = [
  [1440, 900, ""],
  [375, 812, "-portrait"],
  [667, 320, "-landscape"],
  ...(editorial
    ? [
        [768, 1024, "-tablet"],
        [1920, 1080, "-wide"],
      ]
    : []),
];
const selection = process.argv[2] ?? "all";
const run = (name) => selection === "all" || name === selection;
const viewport = (width, height) => ({ width, height });
const scene = (page) => page.locator(`[data-mode=${featureMode}] figure`);
const hero = (page) => page.locator("[data-rainaldi]");
const strip = {
  style: `[data-mode=${featureMode}] figure ~ div, [data-mode=editorial] figure ~ nav, [data-mode=editorial] h1, .preview-note { visibility: hidden !important }`,
};
const url = (mode) => base + "?hero=" + mode;
const posters = editorial
  ? join(archive, "posters", "environment")
  : join(root, "posters");
await mkdir(posters, { recursive: true });
await mkdir(root, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});

async function open(page, mode = featureMode) {
  await page.goto(url(mode), { waitUntil: "domcontentloaded" });
  await expect(hero(page)).toHaveAttribute("data-rainaldi", "ready", {
    timeout: 40000,
  });
  await expect(hero(page).locator("[data-architectural-loader]")).toHaveCount(
    0,
  );
  await page.evaluate(() => document.fonts.ready);
}
async function scroll(page, p) {
  await page.evaluate((p) => {
    const r = document.querySelector("[data-rainaldi]").getBoundingClientRect();
    const stickyTop = document.querySelector("[data-mode=editorial]")
      ? document.querySelector(".site-header").getBoundingClientRect().height
      : 80;
    const distance = r.height - innerHeight + stickyTop;
    window.scrollTo({
      top: p === 0 ? 0 : r.top + scrollY - stickyTop + p * distance,
      behavior: "instant",
    });
  }, p);
  await page.waitForTimeout(340);
}
// Element screenshots can scroll a sticky figure to reveal it. Capture the
// visible viewport instead, so the measurement never drives the camera.
async function scenePixels(page) {
  const frame = await scene(page).boundingBox();
  const viewport = page.viewportSize();
  const left = Math.max(0, Math.round(frame.x));
  const width = Math.min(Math.round(frame.width), viewport.width - left);
  const top = Math.max(0, Math.round(frame.y));
  const height = Math.min(Math.round(frame.height), viewport.height - top);
  const pixels = await page.screenshot(strip);
  return sharp(pixels).extract({ left, top, width, height }).raw().toBuffer();
}
async function capturePoster(page) {
  return sharp(await scene(page).screenshot(strip))
    .webp({ quality: 92 })
    .toBuffer();
}
function distance(a, b) {
  expect(a.length).toBe(b.length);
  return a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
}

try {
  if (run("posters")) {
    for (const [w, h, suffix] of profiles) {
      const page = await browser.newPage({ viewport: viewport(w, h) });
      await open(page);
      for (const [p, label] of [
        [0, "start"],
        [0.94, "complete"],
      ]) {
        await scroll(page, p);
        await writeFile(
          join(posters, label + suffix + ".webp"),
          await capturePoster(page),
        );
      }
      await page.close();
    }
  }

  if (run("views")) {
    for (const [w, h] of sizes) {
      const page = await browser.newPage({
        viewport: viewport(w, h),
        hasTouch: w <= 800,
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await open(page);
      await expect(hero(page).locator("h1")).toHaveCount(1);
      const frame = await scene(page).boundingBox();
      if (editorial) {
        expect(frame).toMatchObject({ x: 0, width: w });
        await expect(scene(page).locator("picture")).toHaveCount(0);
        expect(frame.y + frame.height).toBeLessThanOrEqual(h);
      } else {
        expect(frame).toMatchObject({ x: 0, width: w });
        expect(Math.abs(frame.y + frame.height - h)).toBeLessThan(2);
      }
      const references = [];
      for (const p of shot) {
        await scroll(page, p);
        if (editorial) {
          const current = await scene(page).boundingBox();
          expect(current.x).toBeCloseTo(frame.x, 0);
          expect(current.y).toBeCloseTo(frame.y, 0);
          expect(current.width).toBe(frame.width);
          expect(current.height).toBe(frame.height);
        }
        const layout = await page.evaluate(() => {
          const section = document.querySelector("[data-rainaldi]");
          const overflowing = document.documentElement.scrollWidth > innerWidth;
          const skip = section
            .querySelector("a[href='#home-in-evidenza']")
            .getBoundingClientRect();
          return { overflowing, skipBottom: skip.bottom };
        });
        expect(layout.overflowing).toBe(false);
        expect(layout.skipBottom).toBeLessThanOrEqual(h + 1);
        await page.screenshot({
          path: join(root, w + "-" + Math.round(p * 100) + ".png"),
        });
        if (w === 1440 || w === 375)
          references.push([p, await scenePixels(page)]);
      }
      const reversed = [];
      for (const [p, before] of references.reverse()) {
        await scroll(page, p);
        const raw = await scenePixels(page);
        const delta = distance(raw, before);
        // Chrome dithers the sky gradient differently on touch scroll. Allow
        // sub-visible quantization only when every channel stays within 2/255.
        const peak = raw.reduce(
          (max, value, i) => Math.max(max, Math.abs(value - before[i])),
          0,
        );
        expect(
          delta < 0.5 || peak <= 2,
          `reverse ${w}/${p}: mean ${delta}, peak ${peak}`,
        ).toBe(true);
        reversed.push(+delta.toFixed(3));
      }
      await scroll(page, 0);
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
      const skip = hero(page).locator("a[href='#home-in-evidenza']");
      await skip.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#home-in-evidenza$/);
      await expect
        .poll(() =>
          page
            .locator("#home-in-evidenza")
            .evaluate((e) => e.getBoundingClientRect().top),
        )
        .toBeLessThan(145);
      if (w === 1440 || w === 375)
        await page.screenshot({ path: join(root, w + "-portfolio.png") });
      await scroll(page, 0);
      if (w === 1440) {
        await page.mouse.move(880, 480);
        await page.mouse.wheel(0, 600);
        await expect
          .poll(() => page.evaluate(() => scrollY))
          .toBeGreaterThan(200);
      }
      if (w === 375) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x: 205, y: 590 }],
        });
        for (const y of [540, 480, 420, 360, 300, 240, 180])
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: 205, y }],
          });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await expect
          .poll(() => page.evaluate(() => scrollY))
          .toBeGreaterThan(80);
      }
      expect(errors).toEqual([]);
      console.log("viewport OK", w, h, "reversed RGB deviations", reversed);
      await page.close();
    }
  }

  if (editorial && run("teaser")) {
    for (const [width, height] of sizes.slice(0, 2)) {
      const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
      });
      await page.goto(url(featureMode));
      const teaser = page.getByRole("region", {
        name: "Esplorare il progetto, prima di viverlo.",
      });
      await teaser.scrollIntoViewIfNeeded();
      await teaser.locator("img").evaluate((img) => img.decode());
      await expect(teaser.locator("canvas, iframe")).toHaveCount(0);
      const href = await teaser.getByRole("link").getAttribute("href");
      expect(href).toBe("/esplora");
      expect((await page.request.get(new URL(href, base).href)).status()).toBe(
        200,
      );
      await page.evaluate(() => document.fonts.ready);
      await teaser.screenshot({
        path: join(
          "assets/3d-building/processed/home/explorer-1",
          width === 375 ? "teaser-mobile.jpg" : "teaser.jpg",
        ),
      });
      await page.close();
    }
  }

  if (run("handover")) {
    for (const [w, h, suffix] of profiles) {
      const page = await browser.newPage({ viewport: viewport(w, h) });
      const seen = Promise.withResolvers(),
        release = Promise.withResolvers();
      await page.route("**/construction.glb", async (route) => {
        seen.resolve();
        await release.promise;
        await route.continue();
      });
      await page.goto(url(featureMode), { waitUntil: "domcontentloaded" });
      await seen.promise;
      if (editorial) {
        const loader = hero(page).locator("[data-architectural-loader]");
        await expect(loader).toBeVisible();
        await expect(scene(page).locator("picture")).toHaveCSS(
          "visibility",
          "hidden",
        );
        const before = await scene(page).boundingBox();
        release.resolve();
        await expect(hero(page)).toHaveAttribute("data-rainaldi", "ready");
        await expect(loader).toHaveCount(0);
        await expect(scene(page).locator("picture")).toHaveCount(0);
        expect(await scene(page).boundingBox()).toEqual(before);
        console.log("loader -> first verified frame", w);
        await page.close();
        continue;
      }
      await expect
        .poll(() =>
          hero(page)
            .locator("img")
            .evaluate(
              (img, path) =>
                img.naturalWidth > 0 && img.currentSrc.endsWith(path),
              "start" + suffix + ".webp",
            ),
        )
        .toBe(true);
      await page.evaluate(() => document.fonts.ready);
      const b1 = await scene(page).boundingBox();
      const starting = await sharp(await scene(page).screenshot(strip))
        .raw()
        .toBuffer();
      release.resolve();
      await expect(hero(page)).toHaveAttribute("data-rainaldi", "ready");
      await page.waitForTimeout(410);
      const result = await sharp(await scene(page).screenshot(strip))
        .raw()
        .toBuffer();
      expect(await scene(page).boundingBox()).toEqual(b1);
      const shift = distance(starting, result);
      expect(shift, "poster RGB distance").toBeLessThan(4);
      console.log("poster -> first frame", w, shift.toFixed(2));
      await page.close();
    }
  }

  if (run("fallback")) {
    for (const reason of ["reduce", "webgl", "network", "no-js"]) {
      const page = await browser.newPage({
        viewport: viewport(375, 812),
        reducedMotion: reason === "reduce" ? "reduce" : "no-preference",
        javaScriptEnabled: reason !== "no-js",
      });
      const models = [];
      page.on("request", (r) => {
        if (r.url().endsWith(".glb")) models.push(r.url());
      });
      if (reason === "webgl")
        await page.addInitScript(() => {
          const get = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (t, ...args) {
            return /webgl/i.test(t) ? null : get.call(this, t, ...args);
          };
        });
      if (reason === "network")
        await page.route("**/construction.glb", (r) => r.abort());
      await page.goto(url(featureMode));
      if (reason === "webgl" || reason === "network")
        await expect(hero(page)).toHaveAttribute("data-failed", "scene", {
          timeout: 30000,
        });
      if (reason !== "no-js")
        await expect(hero(page)).toHaveAttribute("data-rainaldi", "static");
      await expect(
        hero(page).locator("[data-architectural-loader]"),
      ).toBeHidden();
      await expect(hero(page).locator("iframe")).toHaveCount(0);
      await expect
        .poll(() =>
          hero(page)
            .locator("img")
            .evaluate(
              (im) =>
                im.naturalWidth > 0 &&
                im.currentSrc.endsWith("complete-portrait.webp"),
            ),
        )
        .toBe(true);
      expect((await hero(page).boundingBox()).height).toBeLessThan(812);
      if (reason === "reduce" || reason === "no-js") expect(models).toEqual([]);
      await page.screenshot({ path: join(root, "static-" + reason + ".png") });
      await page.close();
      console.log("static OK", reason);
    }
  }

  if (run("performance")) {
    const metrics = [];
    for (const [w, h] of sizes.slice(0, 2)) {
      for (const mode of [
        editorial ? "immersive" : "construction",
        featureMode,
      ]) {
        const warm = await browser.newPage({ viewport: viewport(w, h) });
        await open(warm, mode);
        await warm.close();
      }
      for (let pass = 0; pass < 3; pass++) {
        const order =
          pass % 2
            ? [featureMode, editorial ? "immersive" : "construction"]
            : [editorial ? "immersive" : "construction", featureMode];
        for (const mode of order) {
          const page = await browser.newPage({ viewport: viewport(w, h) });
          const errors = [];
          page.on("pageerror", (error) => errors.push(error.message));
          page.on("console", (message) => {
            if (message.type() === "error") errors.push(message.text());
          });
          await page.addInitScript(() => {
            window.addEventListener("message", (event) => {
              if (
                event.origin === location.origin &&
                event.data?.channel === "rainaldi" &&
                event.data.type === "ready" &&
                event.source ===
                  document.querySelector("[data-rainaldi] iframe")
                    ?.contentWindow
              ) {
                window.firstFrameMs ??= performance.now();
              }
            });
            window.cls = 0;
            window.shifts = [];
            window.longTasks = [];
            if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
              new PerformanceObserver((list) => {
                window.longTasks.push(
                  ...list.getEntries().map(({ startTime, duration }) => ({
                    startTime,
                    duration,
                  })),
                );
              }).observe({ type: "longtask", buffered: true });
            }
            new PerformanceObserver((l) => {
              for (const e of l.getEntries())
                if (!e.hadRecentInput) {
                  window.cls += e.value;
                  window.shifts.push({
                    at: e.startTime,
                    value: e.value,
                    sources: e.sources.map(({ node }) => node?.nodeName),
                  });
                }
            }).observe({ type: "layout-shift", buffered: true });
            new PerformanceObserver((l) => {
              for (const e of l.getEntries()) window.lcp = e.startTime;
            }).observe({ type: "largest-contentful-paint", buffered: true });
          });
          await open(page, mode);
          const readyMs = await page.evaluate(() =>
            Math.round(window.firstFrameMs),
          );
          expect(readyMs).toBeGreaterThan(0);
          const stats = await page.evaluate(async () => {
            const rect = document
              .querySelector("[data-rainaldi]")
              .getBoundingClientRect();
            const stickyTop = document.querySelector("[data-mode=editorial]")
              ? document.querySelector(".site-header").getBoundingClientRect()
                  .height
              : 80;
            const span = rect.height - innerHeight + stickyTop;
            const top = rect.top + scrollY - stickyTop;
            const initialCls = window.cls;
            const scrollStart = performance.now();
            const d = [];
            let last,
              index = 0;
            await new Promise((done) => {
              const advance = (t) => {
                if (last !== undefined) d.push(t - last);
                last = t;
                scrollTo({
                  top: top + (span * index) / 80,
                  behavior: "instant",
                });
                if (++index <= 80) requestAnimationFrame(advance);
                else done();
              };
              requestAnimationFrame(advance);
            });
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            d.sort((a, b) => a - b);
            return {
              p50: +d[40].toFixed(1),
              p95: +d[75].toFixed(1),
              cls: window.cls,
              initialCls,
              shifts: window.shifts,
              longTasks: window.longTasks,
              scrollLongTasks: window.longTasks.filter(
                ({ startTime }) => startTime >= scrollStart,
              ).length,
              lcp: Math.round(window.lcp || 0),
            };
          });
          metrics.push({ mode, pass, w, h, readyMs, ...stats, errors });
          await page.close();
        }
      }
    }
    await writeFile(
      join(root, "performance.json"),
      JSON.stringify(metrics, null, 2),
    );
    console.log(JSON.stringify(metrics));
    for (const sample of metrics.filter(({ mode }) => mode === "editorial")) {
      expect(sample.shifts.flatMap(({ sources }) => sources)).not.toContain(
        "FIGURE",
      );
      expect(sample.cls - sample.initialCls).toBeLessThan(0.01);
      expect(sample.errors).toEqual([]);
    }
  }

  if (run("video")) {
    const context = await browser.newContext({
      viewport: viewport(1440, 900),
      recordVideo: { dir: root, size: viewport(1280, 800) },
    });
    const page = await context.newPage(),
      video = page.video();
    await open(page);
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      const r = document
        .querySelector("[data-rainaldi]")
        .getBoundingClientRect();
      const top = r.top + scrollY - 80,
        span = r.height - innerHeight + 80;
      for (const [from, to, ms] of [
        [0, 1, 8500],
        [1, 0, 5200],
        [0, 1.46, 5400],
      ]) {
        await new Promise((done) => {
          const start = performance.now();
          const frame = (t) => {
            const p = Math.min(1, (t - start) / ms);
            scrollTo({
              top: top + span * (from + (to - from) * p),
              behavior: "instant",
            });
            if (p < 1) requestAnimationFrame(frame);
            else done();
          };
          requestAnimationFrame(frame);
        });
        await new Promise((r) => setTimeout(r, 300));
      }
    });
    await context.close();
    await rename(
      await video.path(),
      join(
        root,
        editorial ? "rainaldi-6-scroll.webm" : "rainaldi-5-scroll.webm",
      ),
    );
    console.log("video recorded");
  }
} finally {
  await browser.close();
}
