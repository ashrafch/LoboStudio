import { test, expect } from "@playwright/test";
import sharp from "sharp";

test.skip(
  process.env.LOBO_E2E_EXPLORER !== "1",
  "Richiede la preview Docker con il modello locale",
);
test.use({ reducedMotion: "no-preference" });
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
      await page.goto("/?heroDebug=1", { waitUntil: "commit" });
      const hero = page.locator("[data-mode=editorial]");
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
      const strip = hero.locator("[data-scroll-preview]");
      // Sample the artwork itself, excluding the typography and sticky header.
      const pixels = async () => {
        const image = await hero
          .locator("figure")
          .screenshot({
            style:
              "[data-mode=editorial] figure ~ *, .preview-note {visibility:hidden!important}",
          });
        return sharp(image).resize(80, 48).removeAlpha().raw().toBuffer();
      };
      const difference = (a: Buffer, b: Buffer) =>
        a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
      await move(0.51);
      await expect(strip).toHaveCSS("opacity", "1");
      // CSS background images are not covered by locator visibility.
      await strip.evaluate(async (el) => {
        const image = new Image();
        image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
        await image.decode();
      });
      const half = await pixels();
      await move(0.2);
      const early = await pixels();
      expect(difference(half, early)).toBeGreaterThan(5);
      await move(0.4);
      const loading = await pixels();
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
      await expect(strip).toHaveCount(0);
      await expect(hero.locator("picture")).toHaveCount(0);
      const live = await pixels();
      expect(difference(loading, live)).toBeLessThan(10);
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
    },
  );
}
