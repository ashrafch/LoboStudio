import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
const out = resolve("assets/3d-building/processed/cinematic");
await mkdir(out, { recursive: true });
const url = "http://127.0.0.1:3090/cinematic/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const measurements = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
    [667, 320],
    [768, 1024],
    [1920, 1080],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: width < 801,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(() => {
      window.cinematicCLS = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (!e.hadRecentInput) window.cinematicCLS += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(url);
    await expect(page.locator(".sequence")).toHaveAttribute(
      "data-ready",
      "yes",
      { timeout: 45000 },
    );
    await page.evaluate(() => document.fonts.ready);
    const readyMs = await page.evaluate(() => performance.now());
    for (const [i, p] of [0, 0.25, 0.5, 0.75, 1].entries()) {
      await page.evaluate((v) => {
        const s = document.querySelector(".sequence");
        scrollTo(0, (s.offsetHeight - innerHeight) * v);
      }, p);
      await expect(page.locator(".sequence")).toHaveAttribute(
        "data-scene",
        String(i),
      );
      await page.waitForTimeout(420);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      if (overflow) throw Error("Horizontal overflow " + width);
      if (width === 1440 || i === 0 || i === 2)
        await page.screenshot({
          path: join(out, width + "-" + p * 100 + ".png"),
        });
    }
    await page.getByRole("button", { name: "01 Insieme" }).click();
    await expect(page.locator(".sequence")).toHaveAttribute("data-scene", "0");
    await page.keyboard.press("Home");
    if (width === 1440) {
      await page.getByRole("button", { name: "03 Facciata" }).focus();
      await page.keyboard.press("Enter");
      await expect(page.locator(".sequence")).toHaveAttribute(
        "data-scene",
        "2",
      );
    }
    const cdp = await context.newCDPSession(page);
    if (width === 375) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 220, y: 600 }],
      });
      for (const y of [540, 480, 420, 360, 300, 240, 180]) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: 220, y }],
        });
        await page.waitForTimeout(18);
      }
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    }
    await cdp.send("Performance.enable");
    const cpu = async () =>
      (await cdp.send("Performance.getMetrics")).metrics.find(
        (v) => v.name === "TaskDuration",
      ).value;
    const start = await cpu();
    const profile = await page.evaluate(async () => {
      const samples = [];
      let prev;
      for (let i = 0; i <= 50; i++) {
        scrollTo(
          0,
          Math.round(
            (document.querySelector(".sequence").offsetHeight - innerHeight) *
              (0.35 + (0.25 * i) / 50),
          ),
        );
        const now = await new Promise((r) => requestAnimationFrame(r));
        if (prev) samples.push(now - prev);
        prev = now;
      }
      const ctx = document.querySelector("canvas").getContext("webgl2");
      const info = ctx.getExtension("WEBGL_debug_renderer_info");
      const res = performance
        .getEntriesByType("resource")
        .find((r) => r.name.endsWith("/model.glb"));
      return {
        medianFrame: samples.sort((a, b) => a - b)[25],
        p95Frame: samples[47],
        heap: performance.memory.usedJSHeapSize,
        downloadMs: res.duration,
        cls: window.cinematicCLS,
        renderer: info && ctx.getParameter(info.UNMASKED_RENDERER_WEBGL),
      };
    });
    measurements.push({
      width,
      height,
      readyMs,
      ...profile,
      mainThreadMs: 1000 * ((await cpu()) - start),
      errors,
    });
    if (errors.length) throw Error(errors.join(", "));
    await context.close();
  }
  await writeFile(
    join(out, "performance.json"),
    JSON.stringify(measurements, null, 2),
  );
  console.log(
    measurements.map(({ width, readyMs, medianFrame, cls }) => ({
      width,
      readyMs,
      medianFrame,
      cls,
    })),
  );
} finally {
  await browser.close();
}
