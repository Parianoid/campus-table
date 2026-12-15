import assert from "node:assert/strict";
import { test } from "node:test";
import { promotions } from "../src/lib/coupons";
test("offer exclusivity and final payable in paise", () => {
  const choices = promotions(
    "Momo Junction",
    [{ id: "momos-six", regular: 18000, qty: 1, markdown: 3500 }],
    2000,
    true,
    Date.UTC(2026, 11, 16),
  );
  assert.equal(20000 - choices[0].savings, 15000);
  assert.equal(20000 - choices.find((c) => !c.code)!.savings, 16500);
  assert.match(
    promotions(
      "Wok & Roll",
      [{ id: "momos-ten", regular: 19800, qty: 1, markdown: 0 }],
      2000,
      false,
      0,
    ).find((c) => c.code === "STUDENT")!.reason,
    /₹1 /,
  );
  assert.ok(
    promotions(
      "Wok & Roll",
      [{ id: "roll", regular: 13900, qty: 2, markdown: 0 }],
      2000,
      true,
      Date.UTC(2028, 1, 1),
    ).every((c) => !c.savings),
  );
});
