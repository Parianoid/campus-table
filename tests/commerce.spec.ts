import { test, expect as baseExpect, type Page } from "@playwright/test";
const expect = baseExpect.configure({ timeout: 20000 });
const root = process.env.CAMPUS_TEST_URL || "http://localhost:3100";
async function shot(p: Page, name: string) {
  await p.waitForTimeout(350);
  await p.evaluate(async () =>
    Promise.all(
      Array.from(document.images)
        .filter((i) => i.getBoundingClientRect().top < innerHeight)
        .map((i) => i.decode().catch(() => {})),
    ),
  );
  await p.screenshot({ path: "temp/" + name + ".jpg", animations: "disabled" });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
}
test("discover, compare, customise, combine and track", async ({ page: p }) => {
  test.setTimeout(260000);
  p.setDefaultTimeout(20000);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = async (name: string | RegExp) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.setViewportSize({ width: 1440, height: 960 });
  await p.goto(root);
  await p.getByRole("searchbox").fill("momso");
  await click("Search");
  await expect(p.locator(".dish")).not.toHaveCount(0);
  await shot(p, "discovery");
  await click("+ Compare");
  await p
    .locator(".dish")
    .filter({ hasText: "10 pieces" })
    .first()
    .getByText("+ Compare")
    .click();
  await click(/Compare 2 of/);
  await shot(p, "comparison");
  await click("Close");
  async function add(name: RegExp, choice?: string) {
    await click(name);
    if (choice) await click(choice);
    await shot(p, choice ? "upgrade" : "custom");
    await click(/^Add to cart/);
    await expect(p.locator("dialog")).toHaveCount(0);
  }
  await add(/^Add Steamed veg momos/i);
  await p.locator(".bag").click();
  await p.waitForURL("**/cart");
  await shot(p, "firstcart");
  await expect(p.getByText("₹150", { exact: true }).first()).toBeVisible();
  await p.locator(".coupon").click();
  await shot(p, "coupon");
  await click("Remove coupon");
  await expect(p.getByText("₹165", { exact: true }).first()).toBeVisible();
  await p.locator(".coupon").click();
  await p.getByLabel("Coupon code").fill("momo50");
  await click("Apply");
  await p.goto(root + "/restaurant/momo-junction");
  await p.locator(".menuGroup").first().waitFor();
  await shot(p, "menu");
  await p
    .locator(".dish")
    .filter({ hasText: "Steamed veg momos" })
    .first()
    .getByText("Customise")
    .click();
  await click("Mild");
  await click(/^Add to cart/);
  await add(/^Add Momos & cola/i, "Lime soda +₹10");
  for (const [slug, name] of [
    ["parle-pav-house", "Butter pav bhaji"],
    ["gulmohar-lunch-club", "Paneer butter masala"],
  ]) {
    await p.goto(root + "/restaurant/" + slug);
    await add(new RegExp("^Add " + name + "$", "i"));
  }
  await p.goto(root + "/market/milk");
  await p
    .locator("main button")
    .filter({ hasText: /^\s*add/i })
    .first()
    .click();
  await p.locator(".bag").click();
  await expect(p.locator(".cartline")).toHaveCount(6);
  await click(/One rider/);
  await shot(p, "rider");
  await click(/Arrive together/);
  await shot(p, "combined");
  await click(/Confirm demo payment/);
  await p.waitForURL("**/orders");
  await expect(p.getByText(/Arrive together/).first()).toBeVisible();
  await shot(p, "confirmed");
  await p.goto(root + "/kitchen");
  await click("Delay 15 min");
  await expect(p.getByText(/Delayed/).first()).toBeVisible();
  await p.goto(root + "/orders");
  await click(/Cancel Parle Pav/);
  await expect(p.getByText(/Simulated refund/)).toBeVisible();
  await shot(p, "refund");
  expect(errors).toEqual([]);
});
test("bulk service and mobile navigation", async ({ page: p }) => {
  test.setTimeout(100000);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto(root + "/events");
  await p.getByText("Request catering").click();
  await expect(p.getByText(/Requested/)).toBeVisible();
  await p.goto(root + "/kitchen");
  await p.getByText("Confirm catering").click();
  await expect(p.getByText(/70 Jain \+ 90 regular/)).toBeVisible();
  await p.getByText("Event packing sheet").scrollIntoViewIfNeeded();
  await shot(p, "bulk");
  for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
    await p.setViewportSize({ width, height: 880 });
    await p.goto(root + "/food?q=momos");
    await p.locator(".dish").first().waitFor();
    await shot(p, "food-" + width);
  }
  await p.getByRole("searchbox").fill("nomatchingmeal");
  await expect(p.getByText("No matching dishes")).toBeVisible();
  await shot(p, "empty");
  await p.route("**/api/orders", (r) => r.abort());
  await p.goto(root + "/orders");
  await expect(p.getByText(/History unavailable/)).toBeVisible();
  await shot(p, "failure");
});
