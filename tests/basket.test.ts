import { test } from "node:test";
import assert from "node:assert/strict";
import { dishes } from "../src/lib/campus";
import { line } from "../src/lib/options";
import { blank, quote } from "../src/lib/basket";
const now = Date.UTC(2026, 11, 16, 8);
const item = (id: string) =>
  line(
    id,
    1,
    dishes.find((d) => d.id === id),
  );
test("multiple merchants and market keep paise totals balanced for each route", () => {
  const lines = ["momos-six", "paneer", "pav", "milk"].map(item);
  for (const mode of [0, 1, 2]) {
    const bill = quote({ ...blank, lines, mode }, true, now);
    assert.equal(bill.groups.length, 4);
    assert.equal(
      bill.total,
      bill.groups.reduce(
        (sum, g) =>
          sum +
          g.subtotal +
          g.delivery +
          g.packaging +
          g.tax -
          g.selected.savings,
        0,
      ),
    );
    assert.equal(bill.total, bill.shares.You + bill.shares.Roommate);
    assert.equal(bill.error, "");
  }
});
test("separate preparations, invalid choice, stock and offer checks", () => {
  const l = item("momos-six");
  const second = structuredClone(l);
  second.picks[1] = "Mild";
  assert.equal(quote({ ...blank, lines: [l] }, true, now).total, 15000);
  assert.equal(
    quote({ ...blank, lines: [l], codes: { "Momo Junction": "" } }, true, now)
      .total,
    16500,
  );
  assert.equal(
    quote({ ...blank, lines: [l, second] }, true, now).groups[0].lines.length,
    2,
  );
  assert.throws(() =>
    quote({ ...blank, lines: [{ ...l, picks: ["free"] }] }, true, now),
  );
  assert.ok(
    quote({ ...blank, lines: [{ ...item("momo-combo"), qty: 13 }] }, true, now)
      .error,
  );
});
