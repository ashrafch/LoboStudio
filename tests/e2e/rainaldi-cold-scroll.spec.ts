import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { editorialPlates } from "../../components/rainaldi/hero-timeline";

// The film is the default Home on 3080: these specs cover the WebGL hero.
const editorialHome = "/?hero=editorial";

test.skip(
  process.env.LOBO_E2E_EXPLORER !== "1",
  "Richiede la preview Docker con il modello locale",
);
test.use({ reducedMotion: "no-preference" });
test("La Home offre il poster e permette un nuovo tentativo dopo un errore", async ({
  page,
}) => {
  await page.route("**/construction.glb", (route) => route.abort(), {
    times: 1,
  });
  await page.goto(editorialHome);
  const hero = page.locator("[data-mode=editorial]");
  await expect(hero).toHaveAttribute("data-failed", "scene", {
    timeout: 35000,
  });
  await expect(hero).toHaveAttribute("data-rainaldi", "static", {
    timeout: 5000,
  });
  const retry = hero.getByRole("button", { name: "Riprova il modello 3D" });
  await expect(retry).toBeVisible();
  await expect(hero.locator("picture")).toHaveCSS("visibility", "visible");
  await expect(hero.locator("iframe")).toHaveCount(0);
  await retry.press("Enter");
  await expect(hero).toHaveAttribute("data-rainaldi", "ready", {
    timeout: 30000,
  });
  await expect(hero.locator("[data-architectural-loader]")).toHaveCount(0);
  await expect(hero.locator("picture")).toHaveCount(0);
  await expect(hero.locator("nav a").first()).toBeFocused();
});

test("Explorer riusa il loader senza animazione con movimento ridotto", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(editorialHome);
  const hero = page.locator("[data-mode=editorial]");
  await expect(hero.locator("[data-architectural-loader]")).toBeHidden();
  await expect(hero.locator("canvas, iframe")).toHaveCount(0);
  await page
    .getByRole("link", { name: /Esplora in 3D/ })
    .last()
    .click();
  await page.getByRole("link", { name: /Esplora Rainaldi/ }).click();
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/construction.glb", async (route) => {
    await hold;
    await route.continue();
  });
  await page.getByRole("button", { name: "Avvia il modello 3D" }).click();
  const viewer = page.locator("[data-viewer]"),
    loader = viewer.locator("[data-architectural-loader]");
  await expect(loader).toHaveAttribute("data-phase", "listening");
  await expect(loader.locator("svg").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(loader.locator("svg").last()).toHaveCSS(
    "clip-path",
    /^inset\(84\.2/,
  );
  release();
  await expect(viewer).toHaveAttribute("data-viewer", "ready", {
    timeout: 30000,
  });
  await expect(loader).toHaveCount(0);
  await expect(viewer.locator("img")).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Percorso" })
    .getByRole("link", { name: "Home" })
    .click();
  // The breadcrumb opens the default Home, which is the construction film;
  // with reduced motion it stays a still image and starts no renderer.
  const film = page.locator("section[aria-labelledby=film-title]");
  await expect(film).toBeVisible();
  await expect(film.locator("video, iframe")).toHaveCount(0);
});

test("La Hero conserva lo stesso canvas durante il ridimensionamento", async ({
  page,
}) => {
  await page.goto(editorialHome + "&heroDebug=1");
  const hero = page.locator("[data-mode=editorial]");
  await expect(hero).toHaveAttribute("data-rainaldi", "ready", {
    timeout: 45000,
  });
  const canvas = page.frameLocator("[data-rainaldi] iframe").locator("canvas");
  const original = await canvas.elementHandle();
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
    [667, 320],
    [768, 1024],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(async () => (await canvas.boundingBox())?.width)
      .toBe(width);
    await hero.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const top =
        document.querySelector<HTMLElement>(".site-header")!.offsetHeight;
      scrollTo({
        top: rect.top + scrollY - top + 0.4 * (rect.height - innerHeight + top),
        behavior: "instant",
      });
    });
    await expect
      .poll(() =>
        canvas.evaluate((el) =>
          Number(
            JSON.parse((el as HTMLCanvasElement).dataset.rainaldiFrame ?? "{}")
              .progress,
          ),
        ),
      )
      .toBeCloseTo(0.4, 2);
    expect(await original.evaluate((el) => el.isConnected)).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});
test("Ogni capitolo conserva una finestra di lettura nel primo scroll e al ritorno", async ({
  page,
}) => {
  // Sample the editorial sequence while the production GLB request is pending.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/construction.glb", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto(editorialHome, { waitUntil: "domcontentloaded" });
  const hero = page.locator("[data-mode=editorial]");
  const points = Array.from({ length: 51 }, (_, i) => i / 50);
  const sample = (points: number[]) =>
    hero.evaluate(async (el, points) => {
      const plates = Array.from(el.querySelectorAll("[data-plate]"));
      const top =
        document.querySelector<HTMLElement>(".site-header")!.offsetHeight;
      const rect = el.getBoundingClientRect(),
        origin = rect.top + scrollY - top;
      const results = [];
      for (const p of points) {
        scrollTo({
          top: origin + p * (rect.height - innerHeight + top),
          behavior: "instant",
        });
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        results.push(
          plates.map((node) => Number(getComputedStyle(node).opacity)),
        );
      }
      return results;
    }, points);
  const forward = await sample(points);
  for (const [index, p] of points.entries()) {
    const opacity = forward[index];
    expect(opacity.filter((value) => value > 0.015).length).toBeLessThanOrEqual(
      1,
    );
    editorialPlates.forEach(({ full, release }, chapter) => {
      if (p >= full + 0.001 && p <= release - 0.001)
        expect(opacity[chapter]).toBeGreaterThan(0.99);
    });
  }
  for (let chapter = 0; chapter < editorialPlates.length; chapter++) {
    expect(
      forward.filter((values) => values[chapter] > 0.99).length,
    ).toBeGreaterThanOrEqual(7);
  }
  const reverse = await sample([...points].reverse());
  expect(reverse.reverse()).toEqual(forward);
  release();
});
for (const viewport of [
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
  { width: 667, height: 320 },
]) {
  test(
    "Il primo scroll costruisce Rainaldi prima e dopo il GLB a " +
      viewport.width,
    async ({ page, context }) => {
      await page.setViewportSize(viewport);
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      let resume!: () => void;
      const held = new Promise<void>((resolve) => {
        resume = resolve;
      });
      await page.route("**/construction.glb", async (route) => {
        await held;
        await route.continue();
      });
      await page.goto(editorialHome + "&heroDebug=1", { waitUntil: "commit" });
      const hero = page.locator("[data-mode=editorial]");
      // Input starts as soon as the styled sticky sequence exists. The GLB is
      // still held. Before the stylesheet arrives, its scroll distance is zero.
      await expect
        .poll(() =>
          hero.evaluate(
            (el) => el.getBoundingClientRect().height > innerHeight,
          ),
        )
        .toBe(true);
      const move = async (p: number) =>
        hero.evaluate((node, p) => {
          const top =
            document.querySelector<HTMLElement>(".site-header")!.offsetHeight;
          const r = node.getBoundingClientRect();
          window.scrollTo({
            top: r.top + scrollY - top + p * (r.height - innerHeight + top),
            behavior: "instant",
          });
        }, p);
      const loader = hero.locator("[data-architectural-loader]");
      // Sample the artwork itself, excluding the typography and sticky header.
      const pixels = async () => {
        const image = await hero.locator("figure").screenshot({
          style:
            "[data-mode=editorial] figure ~ *, .preview-note {visibility:hidden!important}",
        });
        return sharp(image).resize(80, 48).removeAlpha().raw().toBuffer();
      };
      const difference = (a: Buffer, b: Buffer) =>
        a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
      await move(0.51);
      await expect(loader).toHaveAttribute("data-phase", "listening");
      await expect(loader.getByRole("status")).toHaveText(
        "Caricamento del modello",
      );
      await expect(hero.locator("picture")).toHaveCSS("visibility", "hidden");
      await expect(hero.locator("[data-scroll-preview]")).toHaveCount(0);
      await move(0.2);
      await expect(loader).toBeVisible();
      await move(0.4);
      await expect(hero.locator("iframe")).toHaveCSS("opacity", "0");
      // Capture the very first state exposed by the parent, before any more input.
      const presentation = hero.evaluate(
        (el) =>
          new Promise<string>((resolve) => {
            const observer = new MutationObserver(() => {
              if (el.getAttribute("data-rainaldi") !== "ready") return;
              observer.disconnect();
              resolve(
                el
                  .querySelector("iframe")!
                  .contentDocument!.querySelector("canvas")!.dataset
                  .rainaldiFrame!,
              );
            });
            observer.observe(el, { attributes: true });
          }),
      );
      resume();
      const first = JSON.parse(await presentation);
      expect(first.progress).toBeCloseTo(0.4, 2);
      expect(
        first.groups.filter((g: { visible: boolean }) => g.visible),
      ).toHaveLength(10);
      await expect(loader).toHaveCount(0);
      await expect(hero.locator("picture")).toHaveCount(0);
      const live = await pixels();
      const read = () =>
        page
          .frameLocator("[data-rainaldi] iframe")
          .locator("canvas")
          .evaluate((el) =>
            JSON.parse((el as HTMLCanvasElement).dataset.rainaldiFrame!),
          );
      await move(0.82);
      await expect
        .poll(
          async () =>
            (await read()).groups.filter((g: { visible: boolean }) => g.visible)
              .length,
        )
        .toBe(18);
      await move(0.4);
      await expect.poll(read).toEqual(first);
      expect(difference(live, await pixels())).toBeLessThan(2);
      const size = await page
        .frameLocator("[data-rainaldi] iframe")
        .locator("canvas")
        .evaluate((el) => {
          const c = el as HTMLCanvasElement;
          return [c.width, c.height, c.clientWidth, c.clientHeight];
        });
      expect(size.slice(0, 2)).toEqual(size.slice(2));
    },
  );
}
