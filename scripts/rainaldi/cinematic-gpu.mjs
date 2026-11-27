import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.goto("http://127.0.0.1:3090/cinematic/");
  await page.waitForSelector('.sequence[data-ready="yes"]');
  const gpu = await page.evaluate(async () => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    if (!timer) return { supported: false };
    let active = null;
    const pending = [],
      samples = [];
    const draw = gl.drawElements;
    gl.drawElements = function (...args) {
      if (!active) {
        active = gl.createQuery();
        gl.beginQuery(timer.TIME_ELAPSED_EXT, active);
        queueMicrotask(() => {
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          pending.push(active);
          active = null;
        });
      }
      return draw.apply(this, args);
    };
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const collect = () => {
      if (gl.getParameter(timer.GPU_DISJOINT_EXT)) {
        for (const q of pending.splice(0)) gl.deleteQuery(q);
        return;
      }
      while (
        pending.length &&
        gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)
      ) {
        const q = pending.shift();
        samples.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(q);
      }
    };
    try {
      const travel =
        document.querySelector(".sequence").offsetHeight - innerHeight;
      for (let i = 0; i < 80; i++) {
        scrollTo(0, travel * (0.2 + (0.55 * i) / 80));
        await frame();
        collect();
      }
      for (let i = 0; i < 8; i++) {
        await frame();
        collect();
      }
      samples.sort((a, b) => a - b);
      return {
        supported: true,
        samples: samples.length,
        medianMs: samples[Math.floor(samples.length * 0.5)],
        p95Ms: samples[Math.floor(samples.length * 0.95)],
      };
    } finally {
      gl.drawElements = draw;
      for (const q of pending) gl.deleteQuery(q);
    }
  });
  console.log(gpu);
  await writeFile(
    "assets/3d-building/processed/cinematic/gpu.json",
    JSON.stringify(gpu, null, 2),
  );
} finally {
  await browser.close();
}
