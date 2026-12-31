import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const preview = process.env.LOBO_E2E_PREVIEW === "1";
const explorer = process.env.LOBO_E2E_EXPLORER === "1";

test("skip navigation focuses the main content below the sticky header", async ({
  page,
}) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 375, height: 812 },
    { width: 667, height: 320 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/servizi");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Vai al contenuto" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    const main = page.getByRole("main");
    await expect(main).toBeFocused();
    const header = (await page.getByRole("banner").boundingBox())!;
    expect((await main.boundingBox())!.y).toBeGreaterThanOrEqual(
      header.height - 1,
    );
  }
});

test("responsive home renders without horizontal overflow", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const immersive = await page
    .locator('[data-mode="immersive"], [data-mode="editorial"]')
    .count();
  await expect(
    page.getByRole("heading", {
      name: immersive ? "Lobo Studio" : "STUDIO LOBO",
      level: 1,
    }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 950 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if ([390, 1440].includes(width))
      await page.screenshot({
        path: testInfo.outputPath("home-" + width + ".png"),
        fullPage: true,
      });
  }
  expect(errors).toEqual([]);
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
});

test("local social cards use the preview origin and keep indexing disabled", async ({
  page,
}) => {
  test.skip(
    !explorer,
    "Richiede la preview Docker con origine locale configurata.",
  );
  for (const path of ["/", "/progetti", "/studio", "/esplora/rainaldi"]) {
    await page.goto(path);
    const card = page.locator('meta[property="og:image"]');
    const image = new URL("/opengraph-image", page.url());
    await expect(card).toHaveAttribute("content", image.href);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    const response = await page.request.get(image.href);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toBe("image/png");
    await response.dispose();
  }
});

test("desktop project menu supports hover, keyboard activation and Escape", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Principale" });
  await nav.getByRole("link", { name: "Progetti", exact: true }).hover();
  const category = nav.getByRole("link", { name: "Nuove costruzioni" });
  await expect(category).toBeVisible();
  await page.mouse.move(5, 200);
  const button = nav.getByRole("button", { name: "Categorie progetti" });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(category).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(category).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  await expect(category).toBeHidden();
});

test("mobile navigation, search URL and empty result", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Apri navigazione" }).click();
  await page.getByRole("button", { name: "Categorie progetti" }).click();
  await page
    .getByRole("navigation", { name: "Principale" })
    .getByRole("link", { name: "Ristrutturazioni e recupero" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Ristrutturazioni e recupero",
      level: 1,
    }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("non-presente");
  await page.getByRole("button", { name: "Cerca", exact: true }).click();
  await expect(page).toHaveURL(/q=non-presente/);
  await expect(page.getByRole("status")).toContainText("0 progetti");
  await page.getByRole("link", { name: "Azzera ricerca" }).click();
  await expect(page).not.toHaveURL(/q=/);
});

test("institutional routes, legal metadata, security headers and not found", async ({
  request,
}) => {
  for (const path of [
    "/studio",
    "/servizi",
    "/clienti",
    "/rassegna-stampa",
    "/contatti",
    "/privacy",
    "/note-legali",
    "/competenze/sisma-emilia-2012",
    "/robots.txt",
    "/sitemap.xml",
    "/opengraph-image",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }
  const privacy = await request.get("/privacy");
  expect(await privacy.text()).toContain("noindex");
  expect(privacy.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect((await request.get("/progetti/categoria/inesistente")).status()).toBe(
    404,
  );
  expect((await request.get("/progetti/inesistente")).status()).toBe(404);
  expect((await request.get("/anteprima-media/inesistente")).status()).toBe(
    404,
  );
  if (!preview) {
    expect((await request.get("/anteprima-media/lobo")).status()).toBe(404);
    expect((await request.get("/progetti/torri-residenziali")).status()).toBe(
      process.env.LOBO_E2E_PUBLIC === "1" ? 200 : 404,
    );
  }
});

test("preview media, carousel, gallery and contact links", async ({
  page,
  request,
}) => {
  test.skip(!preview, "Richiede gli originali locali derivati.");
  await page.goto("/");
  const rail = page.getByRole("region", { name: "Progetti in evidenza" });
  await rail.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      rail
        .locator('li[data-active="true"] img')
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Progetto successivo" }).click();
  await expect(page.locator(".slide-index button").nth(1)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Mostra Torri Spadini" }).click();
  await page
    .getByRole("region", { name: "Progetti in evidenza" })
    .getByRole("link", { name: "Torri Spadini" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Torri Spadini", level: 1 }),
  ).toBeVisible();
  const thumb = page.getByRole("button", { name: /Ingrandisci/ }).first();
  await expect(page.locator(".project-cover-image figcaption")).toContainText(
    "Le due torri viste da via Spadini.",
  );
  await thumb.click();
  const gallery = page.getByRole("dialog");
  await expect(gallery.getByText("1 / 4")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(gallery.getByText("2 / 4")).toBeVisible();
  await expect(
    gallery.getByText(
      "La vista prospettica evidenzia l’alternanza delle logge.",
    ),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(gallery).toBeHidden();
  await expect(thumb).toBeFocused();
  await page.goto("/contatti");
  await expect(
    page.getByRole("link", { name: /Apri il programma di posta/ }),
  ).toHaveAttribute("href", "mailto:studiobolelli@gmail.com");
  expect(
    (await request.get("/anteprima-media/lobo")).headers()["content-type"],
  ).toBe("image/webp");
});

test("gallery keeps its controls visible on a short landscape screen", async ({
  page,
}) => {
  test.skip(!preview, "Richiede la galleria locale di Torri Spadini.");
  await page.setViewportSize({ width: 667, height: 320 });
  await page.goto("/progetti/torri-residenziali");
  const thumbnail = page.getByRole("button", { name: /Ingrandisci/ }).first();
  await thumbnail.click();
  const gallery = page.getByRole("dialog", { name: "Galleria del progetto" });
  for (const name of [
    "Chiudi galleria",
    "Immagine precedente",
    "Immagine successiva",
  ]) {
    await expect(gallery.getByRole("button", { name })).toBeInViewport({
      ratio: 1,
    });
  }
  await gallery.getByRole("button", { name: "Immagine successiva" }).click();
  await expect(gallery.getByText("2 / 4")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(gallery).toBeHidden();
  await expect(thumbnail).toBeFocused();
});

test("failed preview image has a visible fallback", async ({ page }) => {
  test.skip(!preview, "Richiede la modalità di anteprima.");
  await page.goto("/#inizio-home");
  const featured = page.getByRole("region", { name: "Progetti in evidenza" });
  const photo = featured.locator('li[data-active="true"] img');
  const src = await photo.evaluate(
    (el: HTMLImageElement) => el.currentSrc || el.src,
  );
  await page.route(src, (route) => route.fulfill({ status: 404 }));
  await page.reload();
  await expect(
    featured.getByText("Immagine non disponibile").first(),
  ).toBeVisible();
});

test("project tiles preserve framing during hover, keyboard focus and reduced motion", async ({
  page,
}) => {
  test.skip(
    !preview,
    "Richiede almeno una scheda illustrata dell’archivio locale.",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/progetti");
  const menu = page.getByRole("button", { name: "Categorie progetti" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  const tile = page.locator(".project-tile").first();
  const image = tile.locator(".project-card-image");
  const scale = () =>
    image.evaluate((element) => {
      const transform = getComputedStyle(element).transform;
      return transform === "none" ? 1 : new DOMMatrix(transform).a;
    });

  await tile.hover();
  await expect.poll(scale).toBeCloseTo(1, 3);
  await expect(tile.getByRole("heading", { level: 2 })).toHaveCSS(
    "text-decoration-line",
    "underline",
  );
  await page.mouse.move(1, 1);
  await expect.poll(scale).toBeCloseTo(1, 3);
  await tile.focus();
  await expect.poll(scale).toBeCloseTo(1, 3);
  await expect(tile.getByRole("heading", { level: 2 })).toHaveCSS(
    "text-decoration-line",
    "underline",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(scale).toBeCloseTo(1, 3);
  await expect(tile).toBeFocused();
});
