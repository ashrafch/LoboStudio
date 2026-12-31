import { expect, test, type Page } from "@playwright/test";

test.skip(
  process.env.LOBO_E2E_EXPLORER !== "1",
  "Richiede la preview Rainaldi con i piani del modello.",
);

const viewer = (page: Page) => page.locator("[data-viewer]");
async function arrived(page: Page, level: string) {
  await expect(viewer(page)).toHaveAttribute("data-level", level, {
    timeout: 45_000,
  });
  await expect(viewer(page)).toHaveAttribute("data-viewer", "ready", {
    timeout: 45_000,
  });
  await expect(viewer(page)).not.toHaveAttribute("data-travelling", "true", {
    timeout: 15_000,
  });
}

test("dal palazzo alla stanza e ritorno, solo con i comandi della pagina", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const views: string[] = [];
  page.on("response", (response) => {
    const view = /floors\/rooms\/([\w-]+)\.webp/.exec(response.url());
    if (view) views.push(`${view[1]} ${response.status()}`);
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/esplora/rainaldi");
  await expect(viewer(page)).toHaveAttribute("data-viewer", "poster");

  // Choosing a floor on the poster also starts the model.
  await page.getByRole("button", { name: /Secondo piano/ }).focus();
  await page.keyboard.press("Enter");
  await arrived(page, "floor");
  await expect(
    page.getByRole("heading", { name: "Secondo piano" }),
  ).toBeFocused();
  await expect(page).toHaveURL(/piano=P2/);

  await page
    .getByRole("list", { name: "Alloggi" })
    .getByRole("button", { name: /Alloggio B/ })
    .click();
  await arrived(page, "unit");
  const room = page
    .getByRole("list", { name: "Ambienti" })
    .getByRole("button", { name: /Camera matrimoniale/ });
  await room.click();
  await arrived(page, "room");
  await expect(room).toHaveAttribute("aria-pressed", "true");
  // The second floor shares the views rendered for the first.
  expect(views).toContainEqual(
    expect.stringMatching(/^P1-B-camera(-2k)? 200$/),
  );
  await expect(page.getByText("sono illustrativi")).toBeVisible();

  for (const level of ["unit", "floor", "building"]) {
    await page.keyboard.press("Escape");
    await arrived(page, level);
  }
  await expect(page).not.toHaveURL(/piano=/);
  expect(errors).toEqual([]);
});

test("un clic sul modello apre il piano e un indirizzo riapre l’alloggio", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/esplora/rainaldi?piano=P4&alloggio=A");
  await arrived(page, "unit");
  await expect(page.getByRole("heading", { name: "Alloggio A" })).toBeVisible();
  await page.getByRole("button", { name: "Quarto piano" }).click();
  await arrived(page, "floor");
  await page.getByRole("button", { name: "Tutto l’edificio" }).click();
  await arrived(page, "building");

  const frame = (await viewer(page).locator("iframe").boundingBox())!;
  await page.mouse.move(
    frame.x + frame.width * 0.5,
    frame.y + frame.height * 0.5,
  );
  await expect(page.locator("[data-viewer] li button[data-on]")).toHaveCount(1);
  await page.mouse.down();
  await page.mouse.up();
  await arrived(page, "floor");
});

test.describe("sul telefono", () => {
  test.use({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
  });

  test("i comandi stanno sotto il modello e portano nella stanza", async ({
    page,
  }) => {
    await page.goto("/esplora/rainaldi?piano=P2&alloggio=C");
    await arrived(page, "unit");
    // The page's footer starts after the last room, never over the list.
    const list = page.getByRole("list", { name: "Ambienti" });
    const end = (await list.boundingBox())!;
    const footer = (await page.locator("footer").boundingBox())!;
    expect(footer.y).toBeGreaterThanOrEqual(end.y + end.height);
    await list.getByRole("button", { name: /Soggiorno/ }).tap();
    await arrived(page, "room");
    // The model comes back into view under the header.
    const model = (await viewer(page).locator("iframe").boundingBox())!;
    expect(model.y).toBeGreaterThan(40);
    expect(model.y).toBeLessThan(200);
  });
});

test.describe("piani sulla facciata della Home", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a costruzione finita si apre la pianta e lo scroll la richiude", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/?hero=film");
    const film = page.locator("section[aria-labelledby=film-title]");
    const scroll = (share: number) =>
      film.evaluate((node, f) => {
        const top = node.getBoundingClientRect().top + scrollY - 80;
        const distance = (node as HTMLElement).offsetHeight - innerHeight + 80;
        scrollTo({ top: top + distance * f, behavior: "instant" });
      }, share);
    const floors = film.getByRole("group", { name: "Piani" });
    await expect(floors).toBeHidden();
    await scroll(0.9);
    await expect(floors).toBeVisible();

    // The storey under the mouse is named; a click opens its plan.
    await page.mouse.move(560, 430);
    await expect(film.getByRole("heading", { name: /piano$/ })).toBeVisible();
    await floors.getByRole("button", { name: "Quarto piano" }).click();
    await expect(film.getByRole("img", { name: /quarto piano/ })).toBeVisible();
    await expect(
      film.getByRole("link", { name: /Alloggio A/ }),
    ).toHaveAttribute("href", "/esplora/rainaldi?piano=P4&alloggio=A");
    await page.keyboard.press("Escape");
    await expect(film.getByRole("img", { name: /quarto piano/ })).toHaveCount(
      0,
    );
    await floors.getByRole("button", { name: "Primo piano" }).click();
    await expect(film.getByRole("img", { name: /primo piano/ })).toBeVisible();
    await scroll(0.5);
    await expect(floors).toBeHidden();
    await expect(film.getByRole("img", { name: /primo piano/ })).toHaveCount(0);
  });
});

test.describe("con movimento ridotto", () => {
  test.use({ reducedMotion: "reduce" });

  test("la pianta si apre senza animazioni e il video della visita resta fermo", async ({
    page,
  }) => {
    await page.goto("/?hero=film");
    const film = page.locator("section[aria-labelledby=film-title]");
    await film
      .getByRole("group", { name: "Piani" })
      .getByRole("button", { name: "Terzo piano" })
      .click();
    await expect(film.getByRole("img", { name: /terzo piano/ })).toBeVisible();
    const loop = page.locator(".loop-video");
    await loop.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await expect(loop.locator("video")).toHaveJSProperty("paused", true);
    await expect(
      loop.getByRole("button", { name: "Avvia il video" }),
    ).toBeVisible();
  });
});
