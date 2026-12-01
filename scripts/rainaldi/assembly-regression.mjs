import { chromium, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const editorial = process.env.RAINALDI_EDITORIAL_QA === "1";
const mode = process.argv.includes("--editorial") ? "editorial" : "immersive";
const out = join(
  process.env.RAINALDI_QA_OUT ??
    "assets/3d-building/processed/home/" +
      (mode === "editorial" ? "v6/environment" : "v5"),
  editorial ? "editorial-assembly" : "assembly",
);
const base = editorial ? "http://127.0.0.1:3080/" : "http://127.0.0.1:3091/";
const phases = [
  [0, 2],
  [0.2, 6],
  [0.4, 10],
  [0.6, 15],
  [0.82, 18],
  [1, 18],
];
const options = { viewport: { width: 1440, height: 900 } };
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
await mkdir(out, { recursive: true });

const hero = (page) => page.locator("[data-rainaldi]");
const canvas = (page) =>
  page.frameLocator("[data-rainaldi] iframe").locator("canvas");
const url = (mode, probe = "1") =>
  base + "?hero=" + mode + (probe ? "&heroDebug=" + probe : "");
const shot = (p) => Math.round(100 * p);
const visible = (sample) =>
  sample.groups
    .filter((g) => g.visible)
    .map((g) => g.name)
    .sort();
const read = async (page) =>
  JSON.parse(await canvas(page).getAttribute("data-rainaldi-frame"));

async function move(page, p) {
  await page.evaluate((p) => {
    const el = document.querySelector("[data-rainaldi]");
    const r = el.getBoundingClientRect();
    scrollTo({
      top:
        p === 0 ? 0 : r.top + scrollY - 80 + p * (r.height - innerHeight + 80),
      behavior: "instant",
    });
  }, p);
}
async function at(page, p) {
  await expect
    .poll(async () => Math.abs((await read(page)).progress - p))
    .toBeLessThan(0.002);
  return read(page);
}
async function ready(page) {
  await expect(hero(page)).toHaveAttribute("data-rainaldi", "ready", {
    timeout: 40000,
  });
  await page.evaluate(() => document.fonts.ready);
  await expect(canvas(page)).toHaveCount(1);
}
async function record(page, prefix, p) {
  await page.waitForTimeout(220);
  const visibleTitles = await hero(page)
    .locator("h2")
    .evaluateAll(
      (headings) =>
        headings.filter(
          (heading) =>
            Number(getComputedStyle(heading.parentElement).opacity) > 0.2,
        ).length,
    );
  // At an editorial cut the copy fades through zero while the canvas continues.
  if (mode === "editorial" && p === 0.82) {
    expect(visibleTitles).toBeLessThanOrEqual(1);
  } else {
    expect(visibleTitles).toBe(p === 0 ? 0 : 1);
  }
  await page.screenshot({ path: join(out, prefix + "-" + shot(p) + ".png") });
}

try {
  const frameResponse = await fetch(new URL("/__rainaldi/frame.html", base));
  expect(frameResponse.headers.get("cache-control")).toBe("no-store");
  if (editorial) {
    expect(frameResponse.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    const homeResponse = await fetch(base);
    expect(homeResponse.headers.get("x-frame-options")).toBe("DENY");
    expect(await homeResponse.text()).toMatch(
      /data-mode="(?:immersive|editorial)"/,
    );
  }
  const html = await frameResponse.text();
  const scriptPath = html.match(/src="(\.\/frame\.js\?v=[a-f0-9]{16})"/)?.[1];
  expect(scriptPath).toBeTruthy();
  const scriptResponse = await fetch(new URL(scriptPath, frameResponse.url));
  expect(scriptResponse.headers.get("cache-control")).toBe("no-store");
  const scriptHash = createHash("sha256")
    .update(Buffer.from(await scriptResponse.arrayBuffer()))
    .digest("hex");
  expect(scriptPath).toBe("./frame.js?v=" + scriptHash.slice(0, 16));

  const page = await browser.newPage(options);
  const models = new Set(),
    runs = [];
  page.on("request", (req) => {
    if (req.url().endsWith(".glb")) models.add(new URL(req.url()).pathname);
  });
  await page.goto(url(mode), { waitUntil: "domcontentloaded" });
  await ready(page);
  for (const [p, count] of phases) {
    await move(page, p);
    const state = await at(page, p);
    expect(state.mode).toBe(mode);
    if (mode === "editorial") {
      expect(state.visibleGuides).toBe(0);
      expect(state.environmentInstances).toBe(4);
      await expect(hero(page).locator("picture")).toHaveCount(0);
    }
    expect(state.groups.length).toBe(18);
    expect(new Set(state.groups.map((g) => g.name)).size).toBe(18);
    expect(visible(state)).toHaveLength(count);
    expect(visible(state).includes("photovoltaic")).toBe(p >= 0.82);
    if (p >= 0.82)
      expect(state.groups.every((g) => g.scaleY >= 0.999)).toBe(true);
    if (p === 0) expect(visible(state)).toEqual(["PT-slab", "site"]);
    runs.push(state);
    await record(page, mode, p);
  }
  expect([...models]).toEqual(["/__rainaldi/construction.glb"]);
  expect(runs[0].camera).not.toEqual(runs.at(-1).camera);
  for (const [i, [p]] of [...phases.entries()].reverse()) {
    await move(page, p);
    expect(await at(page, p)).toEqual(runs[i]);
  }
  await page.mouse.move(1150, 470);
  await page.mouse.wheel(0, 390);
  await expect
    .poll(async () => visible(await read(page)).length)
    .toBeGreaterThan(2);
  await writeFile(join(out, "groups.json"), JSON.stringify(runs, null, 2));
  await page.close();

  const fixed = await browser.newPage(options);
  await fixed.goto(url(mode, "fixed"), {
    waitUntil: "domcontentloaded",
  });
  await ready(fixed);
  if (mode === "editorial") {
    await fixed.addStyleTag({
      content:
        "[data-mode=editorial] figure {inset:0!important;width:100%!important;height:100%!important;transform:none!important}",
    });
    await fixed.waitForTimeout(350);
  }
  let first;
  for (const [p, count] of phases) {
    await move(fixed, p);
    const state = await at(fixed, p);
    first ??= state;
    expect(state.camera).toEqual(first.camera);
    expect(visible(state)).toHaveLength(count);
    await record(fixed, "fixed-camera", p);
  }
  const [empty, middle, completed] = await Promise.all(
    [0, 0.4, 1].map((p) =>
      sharp(join(out, "fixed-camera-" + shot(p) + ".png"))
        .extract({ left: 590, top: 162, width: 645, height: 593 })
        .raw()
        .toBuffer(),
    ),
  );
  const delta = (a, b) =>
    a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
  expect(delta(empty, middle)).toBeGreaterThan(2);
  expect(delta(middle, completed)).toBeGreaterThan(2);
  await fixed.close();

  const delayed = await browser.newPage(options);
  const requested = Promise.withResolvers(),
    release = Promise.withResolvers();
  await delayed.route("**/construction.glb", async (route) => {
    requested.resolve();
    await release.promise;
    await route.continue();
  });
  await delayed.goto(url(mode), { waitUntil: "domcontentloaded" });
  await requested.promise;
  await move(delayed, 0.4);
  await delayed.waitForTimeout(250);
  await expect(hero(delayed)).toHaveAttribute("data-rainaldi", "loading");
  if (mode === "editorial") {
    await expect(hero(delayed).locator("picture img")).toHaveCSS(
      "opacity",
      "1",
    );
    await expect(hero(delayed).locator("[data-scroll-preview-rows]")).toHaveCSS(
      "opacity",
      "1",
    );
  }
  release.resolve();
  await ready(delayed);
  expect(await at(delayed, 0.4)).toEqual(runs[2]);
  await delayed.close();

  const stale = await browser.newPage(options);
  await stale.route(
    (u) => u.pathname === "/__rainaldi/frame.js",
    (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: 'const send = type => parent.postMessage({channel:"rainaldi",type}, location.origin); send("listening"); send("ready");',
      }),
  );
  await stale.goto(url(mode, ""), { waitUntil: "domcontentloaded" });
  await expect(hero(stale)).toHaveAttribute("data-failed", "renderer");
  await expect(hero(stale)).toHaveAttribute("data-rainaldi", "static");
  await expect(hero(stale).locator("iframe")).toHaveCount(0);
  await stale.close();

  for (const mode of ["construction", "cinematic", "original"]) {
    const other = await browser.newPage(options);
    await other.goto(url(mode), { waitUntil: "domcontentloaded" });
    if (mode === "original") {
      await expect(hero(other)).toHaveCount(0);
      await expect(
        other.getByRole("heading", { level: 1, name: "STUDIO LOBO" }),
      ).toBeVisible();
    } else {
      await ready(other);
      const start = await at(other, 0);
      if (mode === "construction") {
        expect(visible(start)).toEqual(["PT-slab", "site"]);
        await move(other, 0.45);
        expect(visible(await at(other, 0.45)).length).toBeGreaterThan(2);
        await move(other, 0.82);
        expect(visible(await at(other, 0.82))).toHaveLength(18);
        await move(other, 0);
        expect(await at(other, 0)).toEqual(start);
      } else {
        expect(start.modelUrl).toBe("/__rainaldi/model.glb");
        expect(start.groups).toEqual([]);
      }
    }
    await other.close();
  }
  console.log(
    "Visible groups at 0/20/40/60/82/100%:",
    runs.map((s) => visible(s).length),
  );
  console.log(
    "Fixed camera, reverse, wheel, delayed GLB, stale renderer and all modes OK",
  );
} finally {
  await browser.close();
}
