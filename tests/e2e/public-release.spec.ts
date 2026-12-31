import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.skip(
  process.env.LOBO_E2E_PUBLIC !== "1",
  "Richiede la build pubblica con i media autorizzati (docker/compose.public.yaml).",
);

test("every archived project and its photographs are served", async ({
  page,
  request,
}) => {
  await page.goto("/progetti");
  await expect(page.locator(".results")).toHaveText("57 progetti");
  const links = await page
    .locator(".archive a[href^='/progetti/']:not([href*='categoria'])")
    .evaluateAll((all) => [
      ...new Set(all.map((a) => a.getAttribute("href")!)),
    ]);
  expect(links).toHaveLength(57);
  const photos = new Set<string>();
  for (const link of links) {
    const response = await request.get(link);
    expect(response.status(), link).toBe(200);
    for (const [src] of (await response.text()).matchAll(
      /\/anteprima-media\/[a-z0-9-]+/g,
    ))
      photos.add(src);
  }
  expect(photos.size).toBeGreaterThan(35);
  for (const src of photos) {
    const response = await request.get(src);
    expect(response.status(), src).toBe(200);
    expect(response.headers()["cache-control"]).toContain("public");
  }
});

test("material without approval stays out of the public build", async ({
  page,
  request,
}) => {
  for (const name of [
    "lobo",
    "lorenzo-bolelli",
    "facciata",
    "cliente-gabetti",
    "bologna-work-in-progress",
    "sostegnazzo-presentazione",
  ])
    expect((await request.get("/anteprima-media/" + name)).status(), name).toBe(
      404,
    );
  for (const path of ["/", "/studio", "/contatti", "/clienti"]) {
    await page.goto(path);
    await expect(page.locator(".preview-note")).toHaveCount(0);
    const html = await page.content();
    for (const text of ["studiobolelli@", "051 313981", "Gabetti"])
      expect(html, path).not.toContain(text);
  }
});

test("the Home opens on the construction film, whatever the query asks", async ({
  page,
}) => {
  const broken: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400) broken.push(response.url());
  });
  page.on("pageerror", (error) => broken.push(error.message));
  for (const path of ["/", "/?hero=immersive", "/?hero=original"]) {
    await page.goto(path);
    await expect(
      page.locator("section[aria-labelledby=film-title]"),
    ).toBeVisible();
  }
  await expect(page.getByText("Progetti in evidenza").first()).toBeAttached();
  await page.goto("/studio");
  await page.locator("#metodo").scrollIntoViewIfNeeded();
  await page.goto("/esplora");
  await expect(
    page.getByRole("heading", { name: "Rainaldi" }).first(),
  ).toBeVisible();
  expect(broken).toEqual([]);
});

test("the public pages pass the automatic accessibility checks", async ({
  page,
}) => {
  for (const path of [
    "/",
    "/progetti",
    "/progetti/torri-residenziali",
    "/studio",
    "/esplora",
    "/esplora/rainaldi",
  ]) {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations, path).toEqual([]);
  }
});
