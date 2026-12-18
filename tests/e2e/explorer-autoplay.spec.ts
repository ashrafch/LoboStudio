import { expect, test, type Page } from "@playwright/test";

const preview = process.env.LOBO_E2E_PREVIEW === "1";
const explorer = process.env.LOBO_E2E_EXPLORER === "1";

async function openRail(page: Page) {
  await page.goto("/");
  const carousel = page.getByRole("region", { name: "Progetti in evidenza" });
  await carousel.scrollIntoViewIfNeeded();
  const rail = carousel.getByRole("region", {
    name: "Scorri le schede con i tasti freccia",
  });
  await expect(rail).toHaveAttribute("data-loop", "true");
  const dots = carousel
    .getByRole("group", { name: "Seleziona una foto o un video" })
    .getByRole("button");
  await expect(dots.nth(0)).toHaveAttribute("aria-pressed", "true");
  return { carousel, rail, dots };
}

test("the featured rail advances, wraps forward, and stays anchored to the page", async ({
  page,
}) => {
  test.skip(!preview, "Richiede il catalogo della preview.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  const { carousel, rail, dots } = await openRail(page);
  await page.mouse.move(0, 0);
  const position = () => rail.evaluate((el) => el.scrollLeft);
  const first = await position();
  const startY = await page.evaluate(() => scrollY);
  await expect(
    carousel.getByRole("button", { name: "Pausa del carosello" }),
  ).toBeVisible();
  for (let n = 1; n <= 3; n++) {
    await page.clock.runFor(3800);
    await expect(dots.nth(n)).toHaveAttribute("aria-pressed", "true");
  }
  expect(await position()).toBeGreaterThan(first);
  expect(await page.evaluate(() => scrollY)).toBe(startY);

  await dots.last().click();
  await page.clock.runFor(1200);
  await expect(dots.last()).toHaveAttribute("aria-pressed", "true");
  await expect(rail.locator("video[controls]")).toBeVisible();
  expect(
    await rail
      .locator("video[controls]")
      .evaluate((v) => (v as HTMLVideoElement).paused),
  ).toBe(true);
  const last = await position();
  await carousel.getByRole("button", { name: "Riprendi il carosello" }).click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(3750);
  await expect(dots.first()).toHaveAttribute("aria-pressed", "true");
  expect(await position()).toBeGreaterThan(last);
  await page.clock.runFor(1000);
  expect(Math.abs((await position()) - first)).toBeLessThan(2);
});

test("both featured videos play muted and the carousel wraps to the first photo", async ({
  page,
}) => {
  test.skip(!preview, "Richiede i video della preview.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  const { carousel, rail, dots } = await openRail(page);
  const total = await dots.count();
  await dots.nth(total - 3).click();
  await expect(dots.nth(total - 3)).toHaveAttribute("aria-pressed", "true");
  await carousel.getByRole("button", { name: "Riprendi il carosello" }).click();
  await page.mouse.move(0, 0);

  const video = rail.locator("video[controls]");
  for (const position of [total - 2, total - 1]) {
    await page.clock.runFor(3800);
    await expect(dots.nth(position)).toHaveAttribute("aria-pressed", "true");
    await expect(video).toHaveJSProperty("muted", true);
    await expect
      .poll(() =>
        video.evaluate((element: HTMLVideoElement) => element.currentTime),
      )
      .toBeGreaterThan(0.15);
    await expect(
      carousel.getByRole("button", { name: "Pausa del carosello" }),
    ).toBeVisible();
  }
  await page.clock.runFor(3800);
  await expect(dots.first()).toHaveAttribute("aria-pressed", "true");
  await expect(video).toHaveCount(0);

  await dots.last().click();
  await expect(video).toHaveJSProperty("paused", true);
  await video.evaluate((element: HTMLVideoElement) => {
    element.muted = true;
    return element.play();
  });
  await page.mouse.move(0, 0);
  await page.clock.runFor(3800);
  await expect(dots.last()).toHaveAttribute("aria-pressed", "true");
  await expect(video).toHaveJSProperty("paused", false);
});

test("the featured rail advances if the browser blocks a video preview", async ({
  page,
}) => {
  test.skip(!preview, "Richiede i video della preview.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.closest(".featured")) {
        return Promise.reject(
          new DOMException("Blocked preview", "NotAllowedError"),
        );
      }
      return play.call(this);
    };
  });
  const { carousel, rail, dots } = await openRail(page);
  await dots.last().click();
  await carousel.getByRole("button", { name: "Riprendi il carosello" }).click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(2000);
  await expect(rail.locator("video[controls]")).toHaveJSProperty(
    "paused",
    true,
  );
  await page.clock.runFor(2000);
  await expect(dots.first()).toHaveAttribute("aria-pressed", "true");
});

test("hover keeps the rail rotating, visibility suspends it, focus and manual input stop it", async ({
  page,
}) => {
  test.skip(!preview, "Richiede il catalogo della preview.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  const { carousel, rail, dots } = await openRail(page);
  const pause = carousel.getByRole("button", {
    name: "Pausa del carosello",
  });
  const resume = carousel.getByRole("button", {
    name: "Riprendi il carosello",
  });
  await expect(pause).toBeVisible();
  // Looking at a photo with the mouse over it does not stop the carousel.
  await rail.hover();
  await page.clock.runFor(3800);
  await expect(dots.nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await rail.focus();
  await expect(resume).toBeVisible();
  await carousel.getByRole("button", { name: "Progetto successivo" }).click();
  await expect(dots.nth(2)).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await page.clock.runFor(3800);
  await expect(dots.nth(2)).toHaveAttribute("aria-pressed", "true");

  await resume.click();
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(3800);
  await expect(dots.nth(2)).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    scrollTo({ top: 0, behavior: "instant" });
  });
  await expect
    .poll(() => carousel.evaluate((el) => el.getBoundingClientRect().top))
    .toBeGreaterThan(900);
  await page.clock.runFor(3800);
  await expect(dots.nth(2)).toHaveAttribute("aria-pressed", "true");
  await carousel.scrollIntoViewIfNeeded();
  await page.clock.runFor(3900);
  await expect(dots.nth(3)).toHaveAttribute("aria-pressed", "true");
  await pause.click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(3800);
  await expect(dots.nth(3)).toHaveAttribute("aria-pressed", "true");
});

test("the Explorer teaser connects to an exterior viewer with recoverable fallback", async ({
  page,
}) => {
  test.skip(!explorer, "Richiede Docker con il renderer Rainaldi locale.");
  await page.goto("/");
  const teaser = page.getByRole("region", { name: /Esplorare il progetto/ });
  await expect(teaser.locator("iframe, canvas")).toHaveCount(0);
  await teaser.getByRole("link", { name: /Esplora in 3D/ }).click();
  await expect(
    page.getByRole("heading", { name: "Esplora in 3D" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Esplora Rainaldi/ }).click();
  const viewer = page.locator("[data-viewer]");
  await expect(viewer).toHaveAttribute("data-viewer", "poster");
  await expect(viewer.locator("iframe")).toHaveCount(0);
  await page.route("**/construction.glb", (route) => route.abort());
  await page.getByRole("button", { name: "Avvia il modello 3D" }).click();
  await expect(viewer).toHaveAttribute("data-viewer", "failed", {
    timeout: 30000,
  });
  await expect(viewer.locator("img")).toBeVisible();
  await expect(viewer.locator("iframe")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Riprova il modello 3D" }),
  ).toBeFocused();
  await page
    .getByRole("navigation", { name: "Percorso" })
    .getByRole("link", { name: "Home" })
    .click();
  await expect(page).toHaveURL(/\/$/);
});

test("drag and native touch swipe preserve manual navigation", async ({
  page,
  browser,
}) => {
  test.skip(!preview, "Richiede il catalogo della preview.");
  const { carousel, rail, dots } = await openRail(page);
  await expect(
    carousel.getByRole("button", { name: "Riprendi il carosello" }),
  ).toBeDisabled();
  const desktop = (await rail.boundingBox())!;
  const y = desktop.y + Math.min(180, desktop.height / 2);
  await page.mouse.move(desktop.x + desktop.width * 0.8, y);
  await page.mouse.down();
  await page.mouse.move(desktop.x + desktop.width * 0.2, y, { steps: 12 });
  await page.mouse.up();
  await expect(dots.nth(1)).toHaveAttribute("aria-pressed", "true");

  const context = await browser.newContext({
    baseURL: process.env.LOBO_E2E_BASE_URL || "http://127.0.0.1:3217",
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  try {
    const mobile = await context.newPage();
    const { rail, dots } = await openRail(mobile);
    const bounds = (await rail.boundingBox())!;
    const y = bounds.y + bounds.height * 0.45;
    const session = await context.newCDPSession(mobile);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: bounds.x + bounds.width * 0.88, y }],
    });
    for (let step = 1; step <= 10; step++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: bounds.x + bounds.width * (0.88 - step * 0.075), y },
        ],
      });
    }
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(dots.nth(1)).toHaveAttribute("aria-pressed", "true");
  } finally {
    await context.close();
  }
});

test("on a laptop the rail fits the window and page scrolling over it never stops the rotation", async ({
  page,
}) => {
  test.skip(!preview, "Richiede il catalogo della preview.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const carousel = page.getByRole("region", { name: "Progetti in evidenza" });
  const dots = carousel
    .getByRole("group", { name: "Seleziona una foto o un video" })
    .getByRole("button");
  // A trackpad scroll with the cursor resting where the rail arrives.
  await page.mouse.move(683, 400);
  const target = await carousel.evaluate(
    (node) => node.getBoundingClientRect().top + scrollY - 84,
  );
  for (let y = 0; y < target; y += 100) {
    await page.mouse.wheel(Math.random() * 4 - 2, Math.min(100, target - y));
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(800);
  // The rotation may already have moved on while the page scrolled, but it
  // never jumps to the end of the loop and never pauses by itself.
  const pressed = async () => {
    for (let i = 0; i < (await dots.count()); i++)
      if ((await dots.nth(i).getAttribute("aria-pressed")) === "true") return i;
    return -1;
  };
  const start = await pressed();
  expect(start).toBeGreaterThanOrEqual(0);
  expect(start).toBeLessThanOrEqual(1);
  await expect(
    carousel.getByRole("button", { name: "Pausa del carosello" }),
  ).toBeVisible();
  const box = await carousel.boundingBox();
  expect(box!.height).toBeLessThanOrEqual(768 - 80);
  await expect(dots.nth(start + 1)).toHaveAttribute("aria-pressed", "true", {
    timeout: 5000,
  });
});
