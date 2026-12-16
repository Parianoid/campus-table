import { test, expect, type Page } from "@playwright/test";
const root = process.env.CAMPUS_TEST_URL || "http://localhost:3100";
const base = root + "/dineout/restaurants/momo-junction";
const btn = (p: Page, name: string | RegExp) =>
  p.getByRole("button", { name, exact: typeof name === "string" }).first();
async function shot(page: Page, label: string) {
  await page.waitForTimeout(500);
  await page.screenshot({
    path: "temp/dining-" + label + ".jpg",
    animations: "disabled",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
}
async function meal(page: Page, other?: string) {
  await btn(page, "Add Steamed veg momos").click();
  const modal = page.getByRole("dialog");
  if (other) await modal.getByText(other, { exact: true }).click();
  await btn(page, /^Add ·/).click();
}
test("dining category links land below the sticky header and respect meal filters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(base + "/menu");
  const links = page.locator('a[href^="#dishes-"]');
  await links.first().waitFor();
  expect(await links.count()).toBeGreaterThan(1);
  for (const link of await links.all()) {
    const target = await link.getAttribute("href");
    await link.click();
    const heading = page.locator(target! + " h2");
    await expect(heading).toBeInViewport();
    await expect(heading).toHaveText(await link.innerText());
    expect((await heading.boundingBox())!.y).toBeGreaterThan(105);
  }
  await shot(page, "categories");
  await btn(page, "Jain").click();
  await expect(
    page.locator('section[id^="dishes-"] article').first(),
  ).toContainText("Jain available");
  await expect(
    page
      .locator('section[id^="dishes-"] article')
      .filter({ hasText: "Non-veg" }),
  ).toHaveCount(0);
});
test("dining estimate, shared bill, receipts and settlement survive refresh", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(base + "/menu");
  await meal(page);
  await page.getByRole("link", { name: "Review & split bill" }).waitFor();
  await shot(page, "estimate");
  await page.getByRole("link", { name: "Review & split bill" }).click();
  await btn(page, /Split bill/).click();
  await btn(page, "Add guest").click();
  await btn(page, "Equal").click();
  await page.setViewportSize({ width: 390, height: 860 });
  await btn(page, "Lock shares · ₹189").scrollIntoViewIfNeeded();
  await shot(page, "split");
  await btn(page, "Lock shares · ₹189").click();
  await btn(page, /Pay You/).click();
  await btn(page, /Pay Guest 2/).click();
  await expect(page.getByText("Paid in full")).toBeVisible();
  await page.reload();
  await page
    .getByText(/^Receipt #/)
    .first()
    .click();
  await expect(page.getByText("Paid in full")).toBeVisible();
  await shot(page, "receipt");
});
test("QR join across devices, two ordering rounds and service", async ({
  browser,
}) => {
  test.setTimeout(80000);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 950 },
  });
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const host = await context.newPage();
  const staff = await context.newPage();
  try {
    await host.goto(base + "/table");
    await host.getByLabel("Your name").fill("Tara");
    await btn(host, "Start table").click();
    await host.waitForURL(/table\?id=/);
    await btn(host, "Table QR").click();
    const url = await host.getByLabel("Table link").inputValue();
    await shot(host, "qr");
    await btn(host, "Close").click();
    await guest.goto(url);
    await guest.getByLabel("Your name").fill("Nia");
    await btn(guest, "Join table").click();
    await btn(guest, "Water").click();
    await expect(host.getByText("2 of 2 seats")).toBeVisible();
    await meal(host, "Nia");
    await btn(host, "Send round 1").click();
    await expect(guest.getByText(/Round 1 · Kitchen/)).toBeVisible();
    await meal(guest);
    await btn(guest, "Send round 2").click();
    await expect(host.getByText(/Round 2 · Kitchen/)).toBeVisible();
    await staff.goto(root + "/dineout/staff/momo-junction");
    await btn(staff, /Water · Resolve/).click();
    await expect(btn(staff, /Water · Resolve/)).toHaveCount(0);
    await btn(staff, "Start prep").click();
    await btn(staff, "Mark served").click();
    await expect(guest.getByText(/Round 1 · Kitchen · Served/)).toBeVisible();
    await guest.locator("#estimate").scrollIntoViewIfNeeded();
    await shot(guest, "rounds");
    await staff
      .getByText("Dining service", { exact: true })
      .scrollIntoViewIfNeeded();
    await shot(staff, "service");
    await host.reload();
    await btn(host, /Lock shares/).click();
    await btn(host, /Pay Tara/).click();
    await btn(guest, /Pay Nia/).click();
    await expect(host.getByText("Paid in full")).toBeVisible();
    await btn(staff, "Release table").click();
    await expect(guest.getByText("Table released")).toBeVisible();
  } finally {
    await host.close();
    await guest.close();
  }
});
