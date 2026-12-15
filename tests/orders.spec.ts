import { expect, test } from "@playwright/test";
import { line } from "../src/lib/options";
import { dishes } from "../src/lib/campus";
import { blank, quote } from "../src/lib/basket";
const root = process.env.CAMPUS_TEST_URL || "http://localhost:3100";
test("rejects price tampering, isolates sessions and serializes retries", async ({
  request,
  playwright,
}) => {
  const api = root + "/api/orders";
  const guest = await playwright.request.newContext();
  const cart = {
    ...blank,
    mode: 1,
    lines: ["momos-six", "milk"].map((id) =>
      line(
        id,
        1,
        dishes.find((d) => d.id === id),
      ),
    ),
  };
  const { total } = quote(cart, true, Date.now());
  const data = {
    id: crypto.randomUUID(),
    action: "book",
    cart,
    total,
    payment: "UPI",
  };
  expect((await request.get(api)).ok()).toBe(true);
  expect(
    (await request.post(api, { data: { ...data, total: 1 } })).status(),
  ).toBe(400);
  const attempts = await Promise.all([
    request.post(api, { data }),
    request.post(api, { data }),
  ]);
  for (const reply of attempts) {
    expect(reply.ok()).toBe(true);
    expect((await reply.json()).orders).toHaveLength(1);
  }
  const reject = { id: data.id, action: "reject", vendor: "Instamart" };
  expect((await guest.post(api, { data: reject })).status()).toBe(400);
  const response = await request.post(api, { data: reject });
  const [order] = (await response.json()).orders;
  expect(order.groups[1].status).toBe("Rejected");
  expect(order.groups[0].status).toBe("Confirmed");
  expect(order.route.sequence).toEqual(["Momo Junction"]);
  expect((await (await request.get(api)).json()).orders[0].total).toBe(total);
  await guest.dispose();
});
test("filter, navigate back and reset", async ({ page }) => {
  await page.goto(root + "/food?q=momos");
  const veg = page.getByRole("button", { name: "Vegetarian", exact: true });
  await veg.click();
  await page.locator(".vendor").first().click();
  await expect(page.locator(".cover")).toBeVisible();
  await page.goBack();
  await expect(veg).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("");
});
