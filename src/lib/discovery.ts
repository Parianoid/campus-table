import { dishes, restaurants, type Dish } from "./campus";
import { promotions } from "./coupons";
import { open } from "./basket";
export const sorts = [
  "Recommended",
  "Price ↑",
  "Price ↓",
  "Highest rated",
  "Fastest delivery",
  "Nearest",
  "Most savings",
  "Lowest payable",
  "Best per portion",
];
export const filters = [
  "Vegetarian",
  "Pure veg outlet",
  "Jain",
  "Non-veg",
  "Vegan",
  "Offers",
  "Free delivery",
  "Open now",
  "Pickup",
  "Party",
  "Multi-restaurant",
  "4.5+ rating",
  "Under 25 min",
  "Within 2 km",
];
export const allFilters = {
  tags: [] as string[],
  sort: 0,
  q: "",
  min: "",
  max: "",
  final: "",
  ingredient: "",
  exclude: "",
  cuisine: "",
  method: "",
  serves: "",
  size: "",
  rating: "",
  protein: "",
};
export type Filters = typeof allFilters;
function close(a: string, b: string) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i])
      return (
        a.slice(i + 1) === b.slice(i + 1) ||
        a.slice(i + 1) === b.slice(i) ||
        a.slice(i) === b.slice(i + 1) ||
        (a[i] === b[i + 1] &&
          b[i] === a[i + 1] &&
          a.slice(i + 2) === b.slice(i + 2))
      );
  }
  return true;
}
export function matches(query: string, source: string) {
  const value = source.toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every(
      (word) =>
        value.includes(word) ||
        value.split(/\W+/).some((token) => close(word, token)),
    );
}
export function describe(d: Dish, first: boolean, now: number) {
  const r = restaurants.find((r) => r.name === d.vendor)!;
  const offers = promotions(
    r.name,
    [
      {
        id: d.id,
        regular: d.price,
        qty: 1,
        markdown: d.price - (d.offer ?? d.price),
      },
    ],
    2000,
    first,
    now,
  );
  const price = d.offer ?? d.price;
  const payable = d.price + 2000 - offers[0].savings;
  const tags = [
    d.veg ? "Vegetarian" : "Non-veg",
    d.jain && "Jain",
    d.vegan && "Vegan",
    !dishes.some((x) => x.vendor === r.name && !x.veg) && "Pure veg outlet",
    offers[0].savings > 0 && "Offers",
    offers.some((c) => c.code === "FREERIDE" && !c.reason) && "Free delivery",
    open(r, now) && "Open now",
    r.pickup && "Pickup",
    !!d.stock && "Party",
    !!d.stock && "Multi-restaurant",
    r.rating >= 4.5 && "4.5+ rating",
    parseInt(r.eta) < 25 && "Under 25 min",
    r.distance <= 2 && "Within 2 km",
  ];
  const unit = d.portion.match(/^(\d+) (pieces|g|ml)\b/);
  return {
    d,
    r,
    price,
    payable,
    offers,
    tags,
    unit: unit?.[2] ?? "serving",
    cost: payable / Number(unit?.[1] ?? d.serves),
  };
}
export function discover(
  f: Filters,
  first: boolean,
  now: number,
  vendor?: string,
) {
  const cap = f.q.match(/under\s*₹?(\d+)/i);
  const query = f.q
    .replace(/under\s*₹?\d+/i, "")
    .replace(/meals?\s*$/i, "")
    .trim();
  const result = dishes
    .filter((d) => !vendor || d.vendor === vendor)
    .map((d) => describe(d, first, now))
    .filter(
      ({ d, r, tags, price, payable }) =>
        matches(
          query,
          [
            d.name,
            d.kind,
            ...d.ingredients,
            d.vendor,
            r.cuisine,
            d.jain ? "Jain" : "",
            d.vegan ? "vegan" : "",
            d.veg ? "vegetarian" : "non-veg",
            d.method,
          ].join(" "),
        ) &&
        f.tags.every((t) => tags.includes(t)) &&
        price >= Number(f.min) * 100 &&
        (!f.max || price <= Number(f.max) * 100) &&
        (!cap || price < Number(cap[1]) * 100) &&
        (!f.final || payable <= Number(f.final) * 100) &&
        (!f.exclude ||
          !d.allergens.some((a) =>
            f.exclude
              .toLowerCase()
              .split(/,\s*/)
              .filter(Boolean)
              .some((x) => a.toLowerCase().includes(x)),
          )) &&
        matches(f.ingredient, d.ingredients.join(" ")) &&
        matches(f.cuisine, r.cuisine) &&
        matches(f.method, d.method) &&
        matches(f.size, d.portion) &&
        d.serves >= Number(f.serves) &&
        Number(d.rating) >= Number(f.rating) &&
        (!f.protein || (d.protein != null && d.protein >= Number(f.protein))),
    );
  const rank = (x: (typeof result)[number]) =>
    [
      0,
      x.price,
      -x.price,
      -Number(x.d.rating),
      parseInt(x.r.eta),
      x.r.distance,
      -x.offers[0].savings,
      x.payable,
      x.cost,
    ][f.sort];
  return result.sort((a, b) =>
    f.sort === 8 && a.unit !== b.unit
      ? a.unit.localeCompare(b.unit)
      : rank(a) - rank(b),
  );
}
