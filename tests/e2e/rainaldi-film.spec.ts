import { expect, test } from "@playwright/test";

test.skip(
  process.env.LOBO_E2E_EXPLORER !== "1",
  "Richiede la preview Rainaldi con il filmato di costruzione.",
);

test.describe("Film di costruzione", () => {
  test.use({ reducedMotion: "no-preference" });

  test("lo scroll guida il fotogramma nei due sensi e le didascalie seguono", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/?hero=film");
    const film = page.locator("section[aria-labelledby=film-title]");
    const video = film.locator("video");
    await expect(video).toHaveAttribute("data-ready", "true");
    const duration = await video.evaluate((v: HTMLVideoElement) => v.duration);
    expect(duration).toBeGreaterThan(10);

    // The film plays over the first 88% of the section, then the HD facade
    // holds the final view. `fraction` is a position in the film.
    const filmEnd = 0.88;
    const facade = film.locator("img");
    const scrollTo_ = (scroll: number) =>
      film.evaluate((node, f) => {
        const top = node.getBoundingClientRect().top + scrollY - 80;
        const distance = (node as HTMLElement).offsetHeight - innerHeight + 80;
        scrollTo(0, top + distance * f);
      }, scroll);
    const seekTo = async (fraction: number) => {
      await film.evaluate((node, f) => {
        const top = node.getBoundingClientRect().top + scrollY - 80;
        const distance = (node as HTMLElement).offsetHeight - innerHeight + 80;
        scrollTo(0, top + distance * f);
      }, fraction * filmEnd);
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), {
          timeout: 8000,
        })
        .toBeGreaterThan(duration * fraction - 0.6);
      return video.evaluate((v: HTMLVideoElement) => v.currentTime);
    };

    const middle = await seekTo(0.5);
    expect(middle).toBeLessThan(duration * 0.5 + 0.6);
    // During the film the HD still stays hidden.
    expect(
      await facade.evaluate((node) => Number(getComputedStyle(node).opacity)),
    ).toBe(0);
    // Captions are decorative (aria-hidden); the visible one is checked by opacity.
    await expect
      .poll(() =>
        film
          .locator("h2", { hasText: "Involucro e logge" })
          .evaluate((node) =>
            Number(getComputedStyle(node.parentElement!).opacity),
          ),
      )
      .toBeGreaterThan(0.5);
    const end = await seekTo(0.97);
    expect(end).toBeGreaterThan(middle);
    // Past the film the HD facade fades in and holds until the section ends.
    for (const scroll of [0.93, 0.99]) {
      await scrollTo_(scroll);
      await expect
        .poll(() =>
          facade.evaluate((node) => Number(getComputedStyle(node).opacity)),
        )
        .toBeGreaterThan(0.99);
    }
    // Reverse: the frame follows the scroll back.
    await film.evaluate((node) =>
      scrollTo(0, node.getBoundingClientRect().top + scrollY - 80),
    );
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), {
        timeout: 8000,
      })
      .toBeLessThan(0.6);
    await expect(film.getByText("ricostruzione illustrativa")).toBeVisible();
  });
});

test.describe("Film con movimento ridotto", () => {
  test.use({ reducedMotion: "reduce" });

  test("mostra il fotogramma finale e le fasi come elenco", async ({
    page,
  }) => {
    await page.goto("/?hero=film");
    const film = page.locator("section[aria-labelledby=film-title]");
    await expect(film.locator("video")).toHaveCount(0);
    await expect(film.getByRole("img")).toBeVisible();
    await expect(film.getByRole("listitem")).toHaveCount(6);
  });
});

test("l'Explorer alterna vista realistica, di progetto e piani esplosi", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/esplora/rainaldi");
  await page.getByRole("button", { name: "Avvia il modello 3D" }).click();
  const modes = page.getByRole("group", { name: "Lettura del modello" });
  await expect(modes).toBeVisible({ timeout: 45_000 });
  const drawing = modes.getByRole("button", { name: "Progetto" });
  await drawing.click();
  await expect(drawing).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Vista di progetto")).toBeVisible();
  const explode = page.getByRole("button", { name: "Piani esplosi" });
  await explode.click();
  await expect(explode).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("piani separati")).toBeVisible();
  await modes.getByRole("button", { name: "Realistico" }).click();
  await expect(drawing).toHaveAttribute("aria-pressed", "false");
});
