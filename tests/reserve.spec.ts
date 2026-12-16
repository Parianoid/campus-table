import { test, expect, type Page } from "@playwright/test";
import { day, oneDay } from "../src/lib/reserve";
const root = process.env.CAMPUS_TEST_URL || "http://localhost:3100";
const venue = "momo-junction";
const base = root + "/dineout/restaurants/" + venue + "/reserve";
const btn = (p: Page, name: string | RegExp) =>
  p.getByRole("button", { name, exact: typeof name === "string" });
async function capture(p: Page, name: string) {
  await p.waitForTimeout(300);
  await p.screenshot({
    path: "temp/reserve-" + name + ".jpg",
    animations: "disabled",
  });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
}
async function submit(p: Page, name: string, wait = false) {
  await p.getByLabel("Guest name").fill(name);
  await btn(p, wait ? "Review waitlist request" : "Review booking").click();
  await btn(p, wait ? "Join waitlist" : "Confirm demo booking").click();
  await expect(
    p.getByText(wait ? "You’re on the waitlist" : "Your table is booked"),
  ).toBeVisible();
}
test("table hold, waitlist, cancellation, booking and verified staff handoff", async ({
  browser,
}) => {
  test.setTimeout(160000);
  const host = await browser.newPage({
    viewport: { width: 1440, height: 965 },
  });
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  try {
    const url =
      base + "?guests=8&date=" + day(Date.now() + 7 * oneDay) + "&time=18:00";
    await host.goto(url);
    await btn(host, /^T8 .*Available/).click();
    await expect(host.getByText(/Held for/)).toBeVisible();
    await capture(host, "floor");
    await guest.goto(url);
    await expect(btn(guest, /^T8 .*Held/)).toBeDisabled();
    await submit(guest, "Kabir", true);
    await submit(host, "Asha");
    await expect(host.getByAltText("Staff check-in QR")).toBeVisible();
    await capture(host, "confirmed");
    await host.goto(root + "/dineout/bookings");
    host.once("dialog", (d) => d.accept());
    await btn(host, "Cancel").first().click();
    await expect(host.getByText("Cancelled", { exact: true })).toBeVisible();
    await guest.getByRole("link", { name: "Modify" }).click();
    await btn(guest, /^T8 .*Available/).click();
    await expect(guest.getByText(/Held for/)).toBeVisible();
    await capture(guest, "mobile");
    await submit(guest, "Kabir");
    await expect(guest.locator("article canvas")).toBeHidden();
    await guest.getByRole("link", { name: "Staff check-in" }).click();
    await btn(guest, "Check in & seat").first().click();
    await expect(btn(guest, "Complete & release").first()).toBeVisible();
    await capture(guest, "staff");
    await btn(guest, "Complete & release").first().click();
    await guest.goto(root + "/dineout/bookings");
    await expect(guest.getByText("Completed", { exact: true })).toBeVisible();
    await btn(guest, "4 ★").click();
    await guest.getByLabel("Review").fill("Demo visit");
    await btn(guest, "Publish anonymous review").click();
    await expect(guest.getByText("4 ★ Demo visit")).toBeVisible();
  } finally {
    await host.close();
    await guest.close();
  }
});
test("two guests reserve, modify, and cancel at a window table", async ({
  page,
}) => {
  await page.goto(
    base + "?date=" + day(Date.now() + 5 * oneDay) + "&time=13:00",
  );
  await btn(page, /^T1 Window .*Available/).click();
  await submit(page, "Asha");
  await page.getByRole("link", { name: "Modify" }).click();
  await btn(page, /^T2 Window .*Available/).click();
  await submit(page, "Asha");
  await expect(page.getByText(/2 guests · T2/)).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await btn(page, "Cancel").click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
});
