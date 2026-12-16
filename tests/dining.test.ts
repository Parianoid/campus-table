import assert from "node:assert/strict";
import test from "node:test";
import { allocate, diningBill, newSplit, splitBill } from "../src/lib/dining";
import { dishes } from "../src/lib/campus";

test("food-only exclusions, caps and prebook eligibility", () => {
  const context = {
    time: Date.parse("2026-11-16T12:30+05:30"),
    guests: 3,
    code: "FOOD20",
  };
  const drink = dishes.find(
    (d) => d.vendor === "Momo Junction" && d.kind === "Beverages",
  )!;
  const items = [
    { id: "momos-six", qty: 3 },
    { id: drink.id, qty: 1 },
  ];
  const bill = diningBill("momo-junction", items, context);
  assert.equal(bill.discount, 10800);
  assert.equal(
    bill.amounts.reduce((a, b) => a + b),
    bill.total,
  );
  assert.ok(bill.offers.find((o) => o.code === "BOOK30")?.reason);
  assert.equal(
    diningBill("momo-junction", items, {
      ...context,
      booked: true,
      code: "BOOK30",
    }).discount,
    Math.round(bill.subtotal * 0.3),
  );
  assert.equal(
    diningBill("momo-junction", [], {
      ...context,
      manual: 700000,
      code: "TABLE10",
    }).discount,
    20000,
  );
});
test("shared pizza, two-person dessert and beverage reconcile to the last paise", () => {
  const s = newSplit(["A", "B", "C", "D"]);
  const shares = splitBill([40301, 10001, 7000], {
    ...s,
    mode: "Item-wise",
    owners: [s.names, ["A", "C"], ["B"]],
  });
  assert.deepEqual(shares, [15077, 17075, 15075, 10075]);
  assert.deepEqual(
    splitBill([10001], { ...s, sponsor: 3000 }),
    [5501, 1500, 1500, 1500],
  );
  assert.deepEqual(
    splitBill([10001], {
      ...s,
      mode: "Percentage",
      values: [5000, 0, 5000, 0],
    }),
    [5001, 0, 5000, 0],
  );
  assert.throws(() =>
    splitBill([10001], { ...s, mode: "Custom", values: [5000, 5000, 0, 0] }),
  );
  assert.throws(() => splitBill([10001], { ...s, caps: [2500] }));
  assert.equal(
    allocate(231321, [1, 5, 6, 4, 2]).reduce((a, b) => a + b),
    231321,
  );
});
