import { test, expect, type Page } from "@playwright/test";

// Run against an isolated local server. This creates and checks out demo orders.
test("three devices share one order and retain their own receipt after refresh", async ({ browser }) => {
  test.setTimeout(150000);
  const pages = await Promise.all(
    [1440, 390, 768].map((width) =>
      browser.newPage({
        viewport: { width, height: 860 },
        reducedMotion: width === 390 ? "no-preference" : "reduce",
      }),
    ),
  );
  const [host, guest, other] = pages;
  const errors: string[] = [];
  for (const page of pages) page.on("pageerror", (error) => errors.push(error.message));
  const shot = async (page: Page, name: string) => {
    await page.screenshot({ path: "temp/party/" + name + ".png", animations: "disabled" });
  };
  const button = (page: Page, name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  const open = async (page: Page, name: string, link?: string) => {
    await page.goto(
      link ?? (process.env.CAMPUS_TEST_URL || "http://localhost:3100") + "/party?restaurant=parle-pav-house",
    );
    await page.getByLabel("Your name").fill(name);
    await button(page, link ? "Join party" : "Create party").click();
    await button(page, "Invite friends").waitFor();
  };
  try {
    await open(host, "Asha");
    await button(host, "Invite friends").click();
    await host.locator("dialog img").waitFor();
    await shot(host, "qr");
    const link = await host.getByLabel("Party link").inputValue();
    await button(host, "Close").click();
    await Promise.all([open(guest, "Dev", link), open(other, "Riya", link)]);
    await host.getByText("0/3 ready").waitFor();
    await shot(host, "shared");
    await shot(other, "tablet");
    await shot(guest, "guest");
    await other.context().setOffline(true);
    await other.getByText(/Reconnecting…/).waitFor({ timeout: 20_000 });
    await other.context().setOffline(false);
    await other.getByText(/Reconnecting…/).waitFor({ state: "hidden" });
    await Promise.all(
      pages.map(async (page) => {
        if (page !== guest) {
          await button(page, /My preferences/).click();
          await button(page, "Jain").click();
          await page.getByLabel("Your maximum share in ₹").fill("165");
          await button(page, "Save preferences").click();
          await page.locator("dialog").waitFor({ state: "hidden" });
          await expect(button(page, "Add Butter pav bhaji")).toHaveCount(0);
        }
        await button(page, page === guest ? "Add Butter pav bhaji" : "Add Jain pav bhaji").click();
        await button(page, page === guest ? "Spicy" : "Less butter").click();
        if (page === guest) await shot(page, "customize");
        await button(page, /Add · ₹/).click();
        await page.locator("dialog").waitFor({ state: "hidden" });
        await button(page, /Mark ready/).click();
        await button(page, /Undo ready/).waitFor();
      }),
    );
    await host.getByText("3/3 ready").waitFor();
    await button(host, "Review group order").click();
    await shot(host, "payment");
    await button(host, /Confirm demo payment/).click();
    await Promise.all(pages.map((p) => p.getByText("Order placed", { exact: true }).waitFor()));
    await guest.reload();
    await guest.getByText("Order placed", { exact: true }).waitFor();
    await guest.getByText("Kitchen preparation batches").click();
    await expect(guest.getByText("₹393", { exact: true })).toBeVisible();
    await expect(guest.getByText(/2 × Parle Pav House/)).toBeVisible();
    await expect(guest.getByText(/Dev, your share/)).toBeVisible();
    await host.getByText("Kitchen preparation batches").click();
    await host.evaluate(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    await host.screenshot({ path: "temp/party/receipt.png", animations: "disabled", fullPage: true });
    await guest.evaluate(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    await shot(guest, "receipt-mobile");
    for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
      await guest.setViewportSize({ width, height: 860 });
      expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(pages.map((p) => p.close()));
  }
});
