import { expect, test, type Page } from "@playwright/test";

// The film is the default Home on 3080: these specs cover the WebGL hero.
const editorialHome = "/?hero=editorial";

test.skip(
  process.env.LOBO_E2E_EXPLORER !== "1",
  "Richiede la preview Rainaldi.",
);
test.use({ reducedMotion: "no-preference" });

async function holdModel(page: Page) {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/construction.glb", async (route) => {
    await gate;
    await route.continue();
  });
  return resume;
}

test("Il velo della Home copre i comandi e conserva rotellina, tastiera e posizione", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const release = await holdModel(page);
  await page.goto(editorialHome + "&heroDebug=1");
  const hero = page.locator("[data-mode=editorial]");
  const veil = hero.getByRole("region", { name: "Caricamento Rainaldi" });
  await expect(veil).toHaveAttribute("data-phase", "listening");
  expect(await veil.boundingBox()).toEqual({
    x: 0,
    y: 0,
    width: 1440,
    height: 900,
  });
  await expect(veil).toBeFocused();
  const backgroundLink = page
    .locator(".site-header a[href='/progetti']")
    .first();
  expect(
    await backgroundLink.evaluate((el) => Boolean(el.closest("[inert]"))),
  ).toBe(true);
  const target = await backgroundLink.boundingBox();
  await page.mouse.click(
    target!.x + target!.width / 2,
    target!.y + target!.height / 2,
  );
  await expect(page).toHaveURL(/\?hero=editorial&heroDebug=1$/);
  await page.mouse.move(900, 480);
  const nativeScroll = async (input: () => Promise<void>) => {
    const end = page.evaluate(
      () =>
        new Promise<number>((resolve) =>
          addEventListener("scrollend", () => resolve(scrollY), { once: true }),
        ),
    );
    await input();
    return end;
  };
  expect(await nativeScroll(() => page.mouse.wheel(0, 220))).toBeGreaterThan(
    180,
  );
  for (const [key, distance] of [
    ["ArrowDown", 10],
    ["PageDown", 180],
    ["Space", 180],
  ] as const) {
    await page.evaluate(() => scrollTo({ top: 220, behavior: "instant" }));
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    expect(await nativeScroll(() => veil.press(key))).toBeGreaterThan(
      220 + distance,
    );
  }
  await page.evaluate(() => scrollTo({ top: 500, behavior: "instant" }));
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  expect(await nativeScroll(() => veil.press("ArrowUp"))).toBeLessThan(490);

  const y = await hero.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const h = document.querySelector<HTMLElement>(".site-header")!.offsetHeight;
    scrollTo({
      top: rect.top + scrollY - h + 0.4 * (rect.height - innerHeight + h),
      behavior: "instant",
    });
    return scrollY;
  });
  release();
  await expect(hero).toHaveAttribute("data-rainaldi", "ready", {
    timeout: 35000,
  });
  const webgl = await hero
    .locator("iframe")
    .contentFrame()
    .locator("canvas")
    .evaluate((el) =>
      JSON.parse((el as HTMLCanvasElement).dataset.rainaldiFrame!),
    );
  expect(webgl.progress).toBeCloseTo(0.4, 2);
  expect(
    webgl.groups.filter((g: { visible: boolean }) => g.visible),
  ).toHaveLength(10);
  await expect(veil).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  expect(
    await backgroundLink.evaluate((el) => Boolean(el.closest("[inert]"))),
  ).toBe(false);
});

test("Superare la Hero libera il resto della Home mentre il modello è in attesa", async ({
  page,
}) => {
  const release = await holdModel(page);
  await page.goto(editorialHome);
  const hero = page.locator("[data-mode=editorial]");
  const veil = hero.locator("[data-architectural-loader]");
  await expect(veil).toHaveAttribute("data-phase", "listening");
  await page.keyboard.press("End");
  await expect(veil).toHaveCount(0);
  await expect(hero).toHaveAttribute("data-rainaldi", "loading");
  const home = page.getByRole("link", { name: "LOBO, home" });
  await expect(home).toBeVisible();
  await home.focus();
  await expect(home).toBeFocused();
  await page.keyboard.press("Home");
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(veil).toHaveCount(0);
  release();
  await expect(hero).toHaveAttribute("data-rainaldi", "ready", {
    timeout: 35000,
  });
  await expect(veil).toHaveCount(0);
  await expect(home).toBeFocused();
});

test("Uscire dalla Home durante il caricamento libera i controlli della pagina precedente", async ({
  page,
}) => {
  const release = await holdModel(page);
  await page.goto("/studio");
  // The header link opens the default Home (the film); the WebGL Home with
  // its loader is reached by address, then the browser goes back.
  await page.goto(editorialHome, { waitUntil: "commit" });
  await expect(page.locator("[data-architectural-loader]")).toHaveAttribute(
    "data-phase",
    "listening",
  );
  await page.goBack();
  release();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.locator("[data-architectural-loader]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "LOBO, home" })).toBeVisible();
  expect(
    await page
      .locator(".site-header")
      .evaluate((el) => el.hasAttribute("inert")),
  ).toBe(false);
});

test.describe("Telefono orizzontale", () => {
  test.use({ viewport: { width: 667, height: 320 }, hasTouch: true });
  test("Lo swipe verticale attraversa il velo e il movimento ridotto libera la pagina", async ({
    page,
    context,
  }) => {
    const release = await holdModel(page);
    await page.goto(editorialHome);
    const hero = page.locator("[data-mode=editorial]");
    const veil = hero.locator("[data-architectural-loader]");
    await expect(veil).toHaveAttribute("data-phase", "listening");
    expect(await veil.boundingBox()).toEqual({
      x: 0,
      y: 0,
      width: 667,
      height: 320,
    });
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 350, y: 245 }],
    });
    for (const y of [224, 202, 183, 159, 137, 112, 89, 61])
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: 350, y }],
      });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(95);
    await page.emulateMedia({ reducedMotion: "reduce" });
    release();
    await expect(veil).toBeHidden();
    await expect(hero.locator("iframe")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "LOBO, home" })).toBeVisible();
  });
});

test("Il velo dell’Explorer si apre su richiesta e restituisce il focus al comando", async ({
  page,
}) => {
  const release = await holdModel(page);
  await page.goto("/esplora/rainaldi");
  const viewer = page.locator("[data-viewer]");
  const veil = viewer.locator("[data-architectural-loader]");
  await expect(veil).toHaveCount(0);
  const launch = viewer.getByRole("button", { name: "Avvia il modello 3D" });
  await launch.focus();
  await launch.press("Enter");
  await expect(veil).toHaveAttribute("data-phase", "listening");
  await expect(veil).toBeFocused();
  const viewport = page.viewportSize()!;
  expect(await veil.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  release();
  await expect(viewer).toHaveAttribute("data-viewer", "ready", {
    timeout: 35000,
  });
  await expect(veil).toHaveCount(0);
  await expect(
    viewer.getByRole("button", { name: "Ripristina inquadratura" }),
  ).toBeFocused();
  await expect(viewer.locator("iframe")).toHaveCount(1);
});
