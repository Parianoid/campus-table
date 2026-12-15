import { test, expect as baseExpect, type Page } from "@playwright/test";

const expect = baseExpect.configure({ timeout: 20000 });
const root = process.env.CAMPUS_TEST_URL || "http://localhost:3100";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });

async function add(page: Page, dish: string, prep?: string) {
  await button(page, "Add " + dish).click();
  const dialog = page.getByRole("dialog");
  if (prep) await dialog.getByText(prep, { exact: true }).click();
  await dialog.getByRole("button", { name: /Add ·/ }).click();
}

test("one thali credit covers a mixed ticket through verified collection", async ({ page }) => {
  test.setTimeout(160000);
  page.setDefaultTimeout(25000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(root + "/passes");
  await button(page, "Activate Large thali pass").click();
  await page.getByText("15 available · 0 held · 0 redeemed").waitFor();
  await page.goto(root + "/pickup");
  await add(page, "Large thali", "Jain");
  await add(page, "Cold coffee");
  await add(page, "Bombay sandwich", "No onion or garlic");
  await button(page, "Use 1 Large thali credit").click();
  await page.getByLabel("Pickup name").fill("Asha");
  await button(page, "Confirm pickup · ₹120").click();
  const code = await page.locator(".pk-code strong").innerText();
  await page.goto(root + "/kitchen");
  if (process.env.PICKUP_KITCHEN_PIN) {
    await page.getByLabel("Kitchen PIN").fill(process.env.PICKUP_KITCHEN_PIN);
    await button(page, "Unlock").click();
  }
  await button(page, "Accept order").click();
  await expect(page.locator(".pk-batch")).toHaveCount(3);
  await expect(page.locator(".pk-kitchen")).toContainText("Jain");
  await expect(page.locator(".pk-kitchen")).toContainText("No onion or garlic");
  for (let i = 3; i > 0; i--) {
    await expect(button(page, "Confirm collection")).toHaveCount(0);
    await button(page, "Mark ready").first().click();
    await expect(page.locator(".pk-batch")).toHaveCount(i - 1);
  }
  await page.getByLabel("Pickup code").fill(code);
  await button(page, "Confirm collection").click();
  await expect(page.locator(".pk-kitchen .pk-ticket")).toHaveCount(0);
  await page.goto(root + "/passes");
  await expect(page.getByText("14 available · 0 held · 1 redeemed")).toBeVisible();
});

test("non-thali basket survives a reschedule and releases its slot on cancellation", async ({ page }) => {
  test.setTimeout(120000);
  page.setDefaultTimeout(25000);
  await page.setViewportSize({ width: 768, height: 980 });
  await page.goto(root + "/pickup");
  await page.locator(".pk-place").click();
  await button(page, "Juhu").click();
  await button(page, "Show menu").click();
  await page.getByLabel("Search canteen").fill("Poha");
  await add(page, "Poha", "Spicy");
  await page.getByLabel("Search canteen").fill("Dosa & coffee");
  await add(page, "Dosa & coffee");
  await page.getByLabel("Pickup name").fill("Dev");
  await button(page, "Confirm pickup · ₹110").click();
  await button(page, "Reschedule").click();
  await page.locator(".pk-ticket .pk-scroll button").nth(2).click();
  await button(page, "Confirm new time").click();
  await button(page, "Reschedule").waitFor();
  page.once("dialog", (d) => d.accept());
  await button(page, "Cancel pickup").click();
  await page.getByText("Past pickups", { exact: false }).click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
});
