import { test, expect, type Page } from "@playwright/test";
import { products } from "../src/lib/products";
import { money } from "../src/lib/campus";

const root = process.env.CAMPUS_TEST_URL || "http://localhost:3100";
const snapshot = async (page: Page, name: string) => {
  await page.screenshot({ path: "temp/v5/market-" + name + ".jpg", animations: "disabled" });
};

test("Instamart keeps each pack's images, price, nutrition and quantity through navigation", async ({ page }) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 1440, height: 960 });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(root + "/market");
  const all = page.getByRole("region", { name: "All groceries" });
  await expect(all.getByRole("article")).toHaveCount(20);
  await snapshot(page, "home");
  for (const p of products) {
    await test.step(p.id, async () => {
      await all.locator('a[href="/market/' + p.id + '"]').click();
      await expect(page).toHaveURL(root + "/market/" + p.id);
      const detail = page.getByRole("article").filter({ has: page.locator("h1") });
      await expect(detail.locator("h1")).toHaveText(p.name);
      await expect(detail.locator('a[aria-current="page"]')).toHaveText(p.pack);
      await expect(detail.getByText(money(p.price), { exact: true })).toBeVisible();
      await expect(detail).toContainText("MRP " + money(p.mrp));
      await expect(detail).toContainText(p.allergens);
      await expect(detail).toContainText(p.ingredients);
      const thumbs = detail.getByRole("button", { name: /^Show / });
      await expect(thumbs).toHaveCount(p.gallery.length);
      await thumbs.nth(1).click();
      await expect(thumbs.nth(1)).toHaveAttribute("aria-pressed", "true");
      const second = detail.getByRole("button", { name: /^Zoom / }).nth(1).locator("img");
      await expect.poll(() => second.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      if (p.nutrition) {
        await expect(detail).toContainText("Per " + p.nutrition[0]);
        await expect(detail).toContainText(p.nutrition[1] + " kcal");
        await expect(detail.getByText("Protein", { exact: true }).locator("..")).toContainText(p.nutrition[5] + " g");
        await expect(detail.locator('a[href="' + p.source + '"]')).toHaveCount(1);
      } else {
        await expect(detail).toContainText("couldn’t verify a full nutrition panel");
      }
      await detail.getByRole("button", { name: "Add " + p.name, exact: true }).click();
      await expect(detail.locator('[aria-live="polite"]')).toHaveText("1");
      if (p.id === "milk") {
        await page.reload();
        await expect(detail.locator('[aria-live="polite"]')).toHaveText("1");
        await detail.getByText("Nutrition", { exact: true }).scrollIntoViewIfNeeded();
        await snapshot(page, "nutrition");
      }
      await detail.getByRole("button", { name: "Remove one " + p.name, exact: true }).click();
      await expect(detail.getByRole("button", { name: "Add " + p.name, exact: true })).toBeVisible();
      await page.locator('main a[href="/market"]').first().click();
    });
  }
  expect(errors).toEqual([]);
});

test.use({ hasTouch: true });
test("Instamart gallery supports a horizontal swipe, zoom and thumbnail reset", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(root + "/market/milk");
  const slides = page.getByRole("button", { name: /^Zoom / });
  const thumbs = page.getByRole("button", { name: /^Show / });
  await slides.first().scrollIntoViewIfNeeded();
  const b = (await slides.first().boundingBox())!;
  const x = b.x + b.width * 0.85, y = b.y + b.height * 0.5;
  if (browserName === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - b.width * i * 0.07, y }],
      });
      await page.waitForTimeout(25);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.wheel(b.width, 0);
  }
  await expect(thumbs.first()).toHaveAttribute("aria-pressed", "false");
  await slides.nth(1).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();
  const toggle = modal.getByRole("button", { name: "Toggle magnification" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await snapshot(page, "zoom-mobile");
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await thumbs.first().click();
  await expect(thumbs.first()).toHaveAttribute("aria-pressed", "true");
  await snapshot(page, "milk-mobile");
});
