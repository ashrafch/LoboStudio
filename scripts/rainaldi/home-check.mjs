// Local homepage acceptance only. Writes private QA output outside Git.
import { chromium, expect } from "@playwright/test";
import sharp from "sharp";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { resolve, join } from "node:path";
const out = resolve("assets/3d-building/processed/home");
await mkdir(out, { recursive: true });
const url = "http://127.0.0.1:3091/?hero=";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
const selected = process.argv[2] || "all";
function run(name) {
  return selected === "all" || selected === name;
}
async function scroll(page, p) {
  await page.evaluate((v) => {
    const r = document.querySelector("[data-rainaldi]").getBoundingClientRect();
    const top = r.top + scrollY;
    window.scrollTo({
      top: v === 0 ? 0 : top - 80 + v * (r.height - innerHeight + 80),
      behavior: "instant",
    });
  }, p);
  await page.waitForTimeout(400);
}
async function enter(page, mode) {
  await page.goto(url + mode, { waitUntil: "domcontentloaded" });
  if (mode !== "original")
    await expect(page.locator("[data-rainaldi]")).toHaveAttribute(
      "data-rainaldi",
      "ready",
      { timeout: 50000 },
    );
  await page.evaluate(() => document.fonts.ready);
}
const stage = (page) => page.locator("figure:has(iframe) > div").first();
async function recordMetrics(page, mode, videos) {
  const initial = await page.evaluate(() => ({
    readyMs: Math.round(performance.now()),
    lcpMs: Math.round(window.homeLcp || 0),
    cls: window.homeCls,
  }));
  // Allow buffered paint entries and first-view media requests to arrive.
  await page.waitForTimeout(1000);
  initial.lcpMs = await page.evaluate(() => Math.round(window.homeLcp || 0));
  initial.initialVideos = videos.size;
  const model =
    mode === "original"
      ? null
      : await page
          .frames()
          .find((f) => f.url().includes("frame.html"))
          .evaluate(() => {
            const e = performance
              .getEntriesByType("resource")
              .find((e) => e.name.endsWith(".glb"));
            return {
              bytes: e.encodedBodySize,
              durationMs: Math.round(e.duration),
            };
          });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const cpu = async () =>
    (await cdp.send("Performance.getMetrics")).metrics.find(
      (m) => m.name === "TaskDuration",
    ).value;
  const initialCpu = await cpu();
  const perf = await page.evaluate(async () => {
    const host = document.querySelector("[data-rainaldi]");
    const distance = host ? host.offsetHeight - innerHeight + 80 : innerHeight;
    const top = host ? host.getBoundingClientRect().top + scrollY - 80 : 0;
    const frames = [];
    await new Promise((done) => {
      let count = 0,
        last;
      const advance = (t) => {
        if (last !== undefined) frames.push(t - last);
        last = t;
        scrollTo({ top: top + (distance * count) / 60, behavior: "instant" });
        if (++count > 60) done();
        else requestAnimationFrame(advance);
      };
      requestAnimationFrame(advance);
    });
    frames.sort((a, b) => a - b);
    return {
      rafMedianMs: +frames[30].toFixed(1),
      rafP95Ms: +frames[56].toFixed(1),
      cls: window.homeCls,
    };
  });
  return {
    ...initial,
    model,
    ...perf,
    mainThreadMs: Math.round(1000 * ((await cpu()) - initialCpu)),
  };
}
async function observe(page) {
  await page.addInitScript(() => {
    window.homeCls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (!e.hadRecentInput) window.homeCls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.homeLcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
}
try {
  if (run("poster")) {
    for (const [width, height, poster] of [
      [1440, 900, "start.webp"],
      [375, 812, "start-portrait.webp"],
    ]) {
      const page = await browser.newPage({ viewport: { width, height } });
      await enter(page, "construction");
      await scroll(page, 0);
      await writeFile(
        join(out, poster),
        await sharp(await stage(page).screenshot())
          .webp({ quality: 92 })
          .toBuffer(),
      );
      await page.close();
    }
  }
  if (run("views")) {
    for (const [width, height] of [
      [1440, 900],
      [375, 812],
      [768, 1024],
      [667, 320],
      [1920, 1080],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        hasTouch: width < 801,
      });
      try {
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        await page.addInitScript(() => {
          if (window === parent) return;
          window.addEventListener("message", ({ source, data }) => {
            if (source === parent && data?.channel === "rainaldi")
              window.rainaldiProgress = data.progress;
          });
        });
        await enter(page, "construction");
        const renderer = page
          .frames()
          .find((frame) => frame.url().includes("frame.html"));
        const progress = () => renderer.evaluate(() => window.rainaldiProgress);
        await expect(page.locator("h1")).toHaveCount(1);
        const cta = page.locator("[data-rainaldi] a[href='/progetti']");
        await expect(cta).toBeVisible();
        const reference = new Map();
        for (const p of steps) {
          await scroll(page, p);
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBeTruthy();
          const box = await stage(page).boundingBox();
          expect(box.height).toBeGreaterThan(90);
          if (width === 1440 || width === 375 || p === 0.4)
            await page.screenshot({
              path: join(
                out,
                "construction-" + width + "-" + Math.round(100 * p) + ".png",
              ),
            });
          if (width === 1440 || width === 375)
            reference.set(p, {
              rendered: await sharp(await stage(page).screenshot())
                .raw()
                .toBuffer(),
              progress: await progress(),
            });
        }
        for (const [p, forward] of [...reference].reverse()) {
          await scroll(page, p);
          const reverse = await sharp(await stage(page).screenshot())
            .raw()
            .toBuffer();
          expect(await progress()).toBe(forward.progress);
          expect(reverse.length).toBe(forward.rendered.length);
          // Allow compositing differences around antialiased edges.
          const delta =
            reverse.reduce(
              (sum, v, i) => sum + Math.abs(v - forward.rendered[i]),
              0,
            ) / reverse.length;
          expect(
            delta,
            "reversed composition at " + p + " / " + width,
          ).toBeLessThan(0.2);
          console.log("reverse", width, p, delta.toFixed(3));
        }
        if (width === 1440) {
          await scroll(page, 0);
          await page.mouse.move(900, 550);
          await page.mouse.wheel(0, 400);
          await expect
            .poll(() => page.evaluate(() => scrollY))
            .toBeGreaterThan(200);
        }
        if (width === 375) {
          await scroll(page, 0);
          const cdp = await context.newCDPSession(page);
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x: 185, y: 590 }],
          });
          for (const y of [540, 485, 425, 365, 305, 245, 190])
            await cdp.send("Input.dispatchTouchEvent", {
              type: "touchMove",
              touchPoints: [{ x: 185, y }],
            });
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchEnd",
            touchPoints: [],
          });
          expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
        }
        const skip = page.locator('[href="#home-in-evidenza"]');
        await skip.focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/#home-in-evidenza$/);
        expect(errors).toEqual([]);
        console.log("views + navigation OK", width, height);
      } finally {
        await context.close();
      }
    }
  }
  if (run("performance")) {
    const results = [];
    for (const [width, height] of [
      [1440, 900],
      [375, 812],
    ]) {
      for (const mode of ["original", "cinematic", "construction"]) {
        const page = await browser.newPage({ viewport: { width, height } });
        const videos = new Set();
        page.on("request", (req) => {
          if (
            req.resourceType() === "media" ||
            /anteprima-media\/(bologna-work-in-progress|sostegnazzo-presentazione)/.test(
              req.url(),
            )
          )
            videos.add(req.url());
        });
        await observe(page);
        await enter(page, mode);
        const metrics = await recordMetrics(page, mode, videos);
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.waitForTimeout(400);
        if (width === 1440) {
          if (mode === "original") {
            await page.locator("#inizio-home").evaluate((el) =>
              scrollTo({
                top: el.getBoundingClientRect().top + scrollY - 80,
                behavior: "instant",
              }),
            );
            await page.waitForTimeout(500);
          }
          await page.screenshot({
            path: join(out, "comparison-" + mode + ".png"),
          });
        }
        results.push({ width, height, mode, ...metrics });
        await page.close();
      }
    }
    await writeFile(
      join(out, "performance-home.json"),
      JSON.stringify(results, null, 2),
    );
    console.log(JSON.stringify(results));
  }
  if (run("handover")) {
    for (const [width, height] of [
      [1440, 900],
      [375, 812],
    ]) {
      for (const p of [0, 0.4]) {
        const page = await browser.newPage({ viewport: { width, height } });
        const modelRequested = Promise.withResolvers();
        const release = Promise.withResolvers();
        await page.route("**/construction.glb", async (route) => {
          modelRequested.resolve();
          await release.promise;
          await route.continue();
        });
        await page.goto(url + "construction", {
          waitUntil: "domcontentloaded",
        });
        await modelRequested.promise;
        const host = page.locator("[data-rainaldi]");
        await expect(host).toHaveAttribute("data-rainaldi", "loading");
        await page.evaluate(() => document.fonts.ready);
        await scroll(page, p);
        await expect
          .poll(() =>
            host
              .locator("img")
              .evaluate(
                (im) =>
                  im.naturalWidth > 0 &&
                  im.currentSrc.endsWith(
                    im.clientWidth < 400 ? "start-portrait.webp" : "start.webp",
                  ),
              ),
          )
          .toBeTruthy();
        const before = await stage(page).boundingBox();
        const poster =
          p === 0
            ? await sharp(await stage(page).screenshot())
                .raw()
                .toBuffer()
            : null;
        release.resolve();
        await expect(host).toHaveAttribute("data-rainaldi", "ready", {
          timeout: 50000,
        });
        const after = await stage(page).boundingBox();
        expect(after).toEqual(before);
        if (poster) {
          const webgl = await sharp(await stage(page).screenshot())
            .raw()
            .toBuffer();
          expect(poster.length).toBe(webgl.length);
          const mae =
            poster.reduce(
              (sum, value, i) => sum + Math.abs(value - webgl[i]),
              0,
            ) / poster.length;
          expect(
            mae,
            "poster vs first rendered state, mean absolute RGB difference",
          ).toBeLessThan(4);
          console.log("poster -> WebGL", width, mae.toFixed(2));
        } else {
          const reference = await sharp(await stage(page).screenshot())
            .raw()
            .toBuffer();
          await scroll(page, 0.8);
          await scroll(page, p);
          expect(
            reference.equals(
              await sharp(await stage(page).screenshot())
                .raw()
                .toBuffer(),
            ),
          ).toBe(true);
          console.log("delayed GLB loads at existing scroll position", width);
        }
        await page.close();
      }
    }
  }
  if (run("fallback")) {
    for (const reason of ["reduced", "network", "webgl"]) {
      const page = await browser.newPage({
        viewport: { width: 375, height: 812 },
        reducedMotion: reason === "reduced" ? "reduce" : "no-preference",
      });
      const glbs = [];
      page.on("request", (r) => {
        if (r.url().endsWith(".glb")) glbs.push(r.url());
      });
      if (reason === "network")
        await page.route("**/construction.glb", (r) => r.abort());
      if (reason === "webgl")
        await page.addInitScript(() => {
          const get = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
            return /webgl/i.test(type) ? null : get.call(this, type, ...rest);
          };
        });
      await page.goto(url + "construction");
      const hero = page.locator("[data-rainaldi]");
      await expect(hero).toHaveAttribute("data-rainaldi", "static", {
        timeout: 40000,
      });
      await expect(hero.locator("iframe")).toHaveCount(0);
      await expect
        .poll(() =>
          hero
            .locator("img")
            .evaluate(
              (im) =>
                im.currentSrc.endsWith("poster.webp") && im.naturalWidth > 0,
            ),
        )
        .toBeTruthy();
      expect((await hero.boundingBox()).height).toBeLessThanOrEqual(812);
      if (reason === "reduced") expect(glbs.length).toBe(0);
      await page.screenshot({ path: join(out, "static-" + reason + ".png") });
      await page.close();
      console.log("static OK", reason);
    }
  }
  if (run("video")) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: out, size: { width: 1280, height: 800 } },
    });
    const page = await context.newPage();
    const video = page.video();
    await enter(page, "construction");
    await scroll(page, 0);
    const trimStart = await page.evaluate(() => performance.now() / 1000);
    for (const reverse of [false, true]) {
      await page.evaluate(async (back) => {
        const r = document
            .querySelector("[data-rainaldi]")
            .getBoundingClientRect(),
          top = r.top + scrollY - 80,
          dist = r.height - innerHeight + 80;
        await new Promise((done) => {
          const begin = performance.now();
          function frame(t) {
            const p = Math.min(1, (t - begin) / (back ? 4300 : 6500));
            scrollTo({
              top: top + dist * (back ? 1 - p : p),
              behavior: "instant",
            });
            if (p < 1) requestAnimationFrame(frame);
            else done();
          }
          requestAnimationFrame(frame);
        });
      }, reverse);
      await page.waitForTimeout(700);
    }
    await context.close();
    await rename(await video.path(), join(out, "construction-scroll.webm"));
    console.log("video recorded, opening seconds", trimStart);
  }
} finally {
  await browser.close();
}
