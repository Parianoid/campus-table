import { test, expect, type Page } from "@playwright/test";
import { initialChoice } from "../src/lib/consensus";
const root = process.env.CAMPUS_TEST_URL || "http://localhost:3100";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function capture(p: Page, key: string) {
  await p.waitForTimeout(400);
  await p.screenshot({
    path: "temp/v5/group-" + key + ".jpg",
    animations: "disabled",
  });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
}
test("four friends vote with private limits, book a table and see attendance across refreshes", async ({
  browser,
}) => {
  const pages = await Promise.all(
    [1440, 390, 768, 430].map((width) =>
      browser.newPage({
        viewport: { width, height: 925 },
        reducedMotion: "reduce",
      }),
    ),
  );
  const [h, d, r, m] = pages;
  try {
    await h.goto(root + "/dineout/group");
    await h.getByLabel("Your name").fill("Asha");
    await capture(h, "form");
    await button(h, "Create group").click();
    await button(h, "Invite friends").click();
    const link = await h.getByLabel("Invitation link").inputValue();
    await button(h, "Close").click();
    const url = link.replace("/dineout/group", "/api/consensus");
    await d.goto(link);
    await d.getByLabel("Your name").fill("Dev");
    await d.getByLabel("Private limit").fill("700");
    await button(d, "Non-vegetarian").click();
    await capture(d, "mobile");
    await button(d, "Join group").click();
    await button(d, "Confirm attendance").click();
    await expect(button(d, "I’m going ✓")).toBeVisible();
    const responses = await Promise.all(
      [r, m].map((p, i) =>
        p.request.post(url, {
          data: {
            action: "join",
            choice: {
              ...initialChoice,
              name: i ? "Maya" : "Riya",
              diet: i ? "Vegetarian" : "Jain",
              max: i ? 35000 : 50000,
            },
          },
        }),
      ),
    );
    for (const x of responses) expect(x.ok()).toBe(true);
    const data = await (await h.request.get(url)).json();
    expect(data.members).toHaveLength(4);
    expect(JSON.stringify(data).match(/"max":/g)).toHaveLength(1);
    const deny = await d.request.post(url, {
      data: {
        action: "select",
        slug: "platform-seven",
        revision: data.revision,
      },
    });
    expect(deny.ok()).toBe(false);
    await h.reload();
    await h.getByLabel("Find a match").fill("Platform Seven");
    const card = h.getByRole("article").filter({ hasText: "Platform Seven" });
    await expect(card).toContainText("Jain");
    await card.getByText("Vote", { exact: true }).click();
    await expect(card).toContainText("3 pts");
    await button(h, "Compare shortlist (1)").click();
    await capture(h, "votes");
    await card.getByText("Choose", { exact: true }).click();
    await h.getByText("Book for the group").click();
    await h.getByRole("button", { name: /^T2 .*Available/ }).click();
    await h.getByLabel("Guest name").fill("Asha");
    await button(h, "Review booking").click();
    await button(h, "Confirm demo booking").click();
    await expect(h.getByText("Your table is booked")).toBeVisible();
    await d.reload();
    await expect(d.getByText(/Confirmed · .*T2/)).toBeVisible();
    await capture(d, "ticket");
    await h.goto(root + "/dineout/bookings");
    h.once("dialog", (x) => x.accept());
    await button(h, "Cancel").first().click();
    await expect(h.getByText("Cancelled", { exact: true })).toBeVisible();
    await d.reload();
    await expect(button(d, "My preferences")).toBeVisible();
  } finally {
    await Promise.all(pages.map((p) => p.close()));
  }
});
