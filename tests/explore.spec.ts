import { test, expect, type Page } from "@playwright/test";

const home =
  (process.env.CAMPUS_TEST_URL || "http://localhost:3100") + "/dineout";
const venue = home + "/restaurants/platform-seven";
const shot = (page: Page, name: string) =>
  page.screenshot({
    path: "temp/v5/explore-" + name + ".jpg",
    animations: "disabled",
  });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
test.beforeEach(async ({ page }) => {
  test.setTimeout(120000);
  page.on("pageerror", (e) => {
    throw e;
  });
});
test("Home campaigns, responsive discovery and detail", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [route, ready] of [
    [home, ".do-hero"],
    [home + "/discover", ".do-grid"],
    [venue, ".dp-cover"],
  ]) {
    await page.goto(route);
    await expect(page.locator(ready)).toBeVisible();
    for (const width of [360, 390, 768, 1051, 1440, 1920]) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 980 });
      await page.evaluate(() => document.fonts.ready);
      await shot(page, ready.slice(1) + "-" + width);
      expect
        .soft(
          await page.evaluate(() => document.documentElement.scrollWidth),
          ready + " at " + width,
        )
        .toBeLessThanOrEqual(width);
      expect
        .soft(
          await page
            .locator(ready)
            .evaluate((el) => el.getAnimations({ subtree: true }).length),
        )
        .toBe(0);
    }
    if (route === home) {
      await button(page, "Dinner with a view.").click();
      await expect(
        page.getByRole("heading", { name: "Dinner with a view." }),
      ).toBeVisible();
      await page.getByText("Explore rooftops").click();
      await expect(page.locator(".do-body h1")).toHaveText(
        "Rooftop restaurants",
      );
    }
  }
});

test("All 18 collections link to populated results", async ({ page }) => {
  await page.goto(home);
  const links = page.locator("a.do-category");
  await expect(links).toHaveCount(18);
  const names = await links.allTextContents();
  expect(new Set(names).size).toBe(18);
  for (const [i, name] of names.entries()) {
    await test.step(name, async () => {
      await links.nth(i).click();
      await expect(page.locator(".do-body h1")).toHaveText(name);
      await expect(page.locator(".do-grid article").first()).toBeVisible();
      await page.goBack();
    });
  }
});

test("Search, location, dietary and budget filters, map, comparison and saved places", async ({
  page,
}) => {
  await page.goto(home);
  const search = page.getByRole("searchbox", { name: "Find restaurants" });
  const cards = page.locator(".do-grid article");
  await search.fill("Platform Seven");
  await search.press("Enter");
  await expect(cards).toHaveCount(1);
  await button(page, "Save Platform Seven").click();
  await button(page, "Compare Platform Seven").click();
  await button(page, "Map").click();
  await page.locator(".do-pin[title='Platform Seven']").click();
  await expect(page.locator(".do-map h3")).toHaveText("Platform Seven");
  await expect(page.locator(".leaflet-control-attribution")).toContainText(
    "OpenStreetMap",
  );
  await button(page, "Search this area").click();
  await expect(cards).toHaveCount(1);
  await shot(page, "map");
  await button(page, "List").click();
  await search.fill("zzzzzz");
  await expect(page.getByText("No matching tables")).toBeVisible();
  await button(page, "Filters").click();
  await button(page, "Clear all").click();
  await button(page, "Jain").click();
  await button(page, "Done").click();
  await expect(search).toHaveValue("");
  await button(page, "Mumbai").click();
  await button(page, "Vile Parle").click();
  await expect(cards.first()).toContainText("Vile Parle");
  await button(page, "Reset").click();
  await page.locator(".do-bar button").nth(3).click();
  const range = page.getByLabel("₹ per guest");
  await range.focus();
  await range.press("Home");
  await button(page, "Done").click();
  await expect(page.getByText("No matching tables")).toBeVisible();
  await button(page, "Reset").click();
  await cards
    .filter({ hasNotText: "Platform Seven" })
    .first()
    .getByRole("button", { name: /^Compare / })
    .click();
  await button(page, "Compare 2 of 3").click();
  await expect(page.getByRole("dialog").locator("h3")).toHaveCount(2);
  await shot(page, "compare");
  await page.keyboard.press("Escape");
  await page.locator(".do-nav").getByText("Saved").click();
  await expect(page).toHaveURL(home + "/saved");
  await expect(cards).toHaveCount(1);
  await page.reload();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Platform Seven");
});

test("Photo categories, fullscreen gallery, zoom, keyboard, thumbnails and reviews", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto(venue);
  await page.locator(".dp-cover").click();
  const album = page.locator(".dp-grid button");
  for (const category of [
    "Interiors",
    "Seating",
    "Food",
    "Ambience",
    "Exterior",
    "Menu",
  ]) {
    await button(page, category).click();
    await expect(album.first()).toBeVisible();
  }
  await button(page, "All").click();
  await album.first().click();
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(viewer).toBeVisible();
  await button(page, "Next photo").click();
  await expect(viewer.locator("b")).toHaveText(/^2 \//);
  await button(page, "Zoom photo").click();
  await expect(button(page, "Zoom photo")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, "Zoom photo")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await viewer.locator("button:has(img)").last().click();
  await expect(viewer.locator("b")).toContainText(
    (await album.last().innerText()).trim(),
  );
  await viewer
    .locator(".dp-zoom img")
    .evaluate((img) => (img as HTMLImageElement).decode());
  await shot(page, "gallery");
  await page.keyboard.press("Escape");
  await page.locator("a[href$='/reviews']").click();
  await expect(page.getByText("From completed visits")).toBeVisible();
  await shot(page, "reviews");
});
