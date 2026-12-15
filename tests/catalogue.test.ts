import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { dishes, restaurants, photo } from "../src/lib/campus";
import { products } from "../src/lib/products";

test("menu and market keys stay unambiguous for shared checkout", () => {
  const ids = [...dishes, ...products].map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(
    new Set(restaurants.map((r) => r.slug)).size,
    restaurants.length,
  );
  assert.ok(restaurants.length >= 12 && dishes.length >= 100);
  for (const restaurant of restaurants) {
    assert.ok(dishes.filter((d) => d.vendor === restaurant.name).length >= 6);
    assert.ok(existsSync("public" + photo(restaurant.image)));
  }
  for (const d of dishes) {
    assert.ok(existsSync("public" + photo(d.image)), d.id);
    assert.ok(restaurants.some((r) => r.name === d.vendor));
    assert.ok(Number.isInteger(d.price) && d.price > 0);
    if (d.offer !== null) assert.ok(d.offer < d.price && d.offer > 0);
    if (d.vegan || d.jain) assert.ok(d.veg);
    if (d.components) {
      assert.ok(d.components.every((item) => item.stock > 0));
      assert.ok(
        d.components.reduce((sum, c) => sum + c.price, 0) > d.price,
        d.id,
      );
    }
  }
});

test("grocery cards, galleries and nutrition panels reference existing assets and sources", () => {
  assert.equal(products.length, 20);
  for (const p of products) {
    assert.ok(new Set(p.gallery).size >= 2 && p.gallery[0] === p.image);
    for (const image of p.gallery)
      assert.ok(existsSync("public" + image), image);
    assert.ok(Number.isInteger(p.price) && p.mrp >= p.price && p.price > 0);
    if (p.nutrition) assert.match(p.source ?? "", /^https:\/\//);
  }
  const milk = products.find((p) => p.id === "milk")!;
  assert.equal(milk.pack, "180 ml");
  assert.deepEqual(milk.nutrition, ["180 ml bottle", 104, 8.6, 8.6, 5.4, 5.4]);
  assert.equal(products.find((p) => p.id === "maggi")?.nutrition, undefined);
});
