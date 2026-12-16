import { dishes, restaurants, photo, type Restaurant } from "./campus";
import { products } from "./products";
import { ist, promotions } from "./coupons";
import { extras, type Line } from "./options";
import { routes, marketStop, gates } from "./routing";
import { allocate, splitBill, type Split } from "./dining";
export type Cart = {
  split?: Split;
  lines: Line[];
  gate: number;
  mode: number;
  codes: Record<string, string>;
  budgets: Record<string, number>;
};
export const blank: Cart = {
  lines: [],
  gate: 0,
  mode: 0,
  codes: {},
  budgets: {},
};
export function open(r: Restaurant, now: number) {
  const h = ist(now).getUTCHours();
  return h >= r.open && h < r.close;
}
export function resolve(l: Line) {
  const { id, picks, qty, note, owner } = l;
  if (
    !Number.isInteger(qty) ||
    qty < 1 ||
    qty > 30 ||
    !Array.isArray(picks) ||
    typeof note !== "string" ||
    note.length > 150 ||
    !["You", "Roommate"].includes(owner)
  )
    throw Error("Check your basket");
  const d = dishes.find((d) => d.id === id);
  const p = products.find((p) => p.id === id);
  if (d)
    return {
      id,
      picks,
      qty,
      note,
      owner,
      merchant: d.vendor,
      name: d.name,
      image: photo(d.image),
      regular: d.price + extras(d, picks),
      markdown: d.price - (d.offer ?? d.price),
      stock: Math.min(d.stock, ...(d.components?.map((c) => c.stock) ?? [])),
      cold: /ice cream|kulfi|shake/i.test(d.name),
    };
  if (!p || picks.length) throw Error("Unknown item");
  return {
    id,
    picks,
    qty,
    note,
    owner,
    merchant: marketStop.name,
    name: p.name,
    image: p.image,
    regular: p.price,
    markdown: 0,
    stock: p.stock,
    cold: true,
  };
}
export function quote(cart: Cart, first: boolean, now: number) {
  if (
    !Array.isArray(cart.lines) ||
    cart.lines.length > 60 ||
    !Number.isInteger(cart.gate) ||
    !gates[cart.gate]
  )
    throw Error("Invalid basket");
  const rows = cart.lines.map(resolve);
  const vendors = [...new Set(rows.map((r) => r.merchant))];
  const stops = vendors.map((name) => {
    const r = restaurants.find((r) => r.name === name) ?? marketStop;
    const lines = rows.filter((l) => l.merchant === name);
    return {
      name,
      lat: r.lat,
      lng: r.lng,
      prep: r.prep,
      load: lines.reduce((n, l) => n + l.qty, 0),
      cold: lines.some((l) => l.cold),
    };
  });
  const choices = routes(stops, cart.gate);
  const route = choices[cart.mode] ?? choices[0];
  let remaining = route.fee,
    welcome = false;
  const groups = vendors.map((name, i) => {
    const restaurant = restaurants.find((r) => r.name === name);
    const lines = rows.filter((r) => r.merchant === name);
    const subtotal = lines.reduce((n, l) => n + l.regular * l.qty, 0);
    const fee =
      route.mode === "One rider"
        ? Math.floor(remaining / (vendors.length - i))
        : restaurant
          ? 2000
          : 1500;
    remaining -= fee;
    const offers = promotions(name, lines, fee, first && !welcome, now);
    const code =
      cart.codes[name] ??
      (lines.some((l) => l.id === "momos-six") ? "MOMO50" : "");
    const selected =
      offers.find((o) => o.code === code && !o.reason) ??
      offers.find((o) => !o.code)!;
    if (selected.code === "WELCOME") welcome = true;
    const unavailable =
      restaurant && !open(restaurant, now)
        ? "Closed now"
        : lines.some(
              (l) =>
                lines.reduce((n, x) => n + (x.id === l.id ? x.qty : 0), 0) >
                l.stock,
            )
          ? "Not enough stock"
          : "";
    const packaging = restaurant ? 300 : 0;
    return {
      name,
      lines,
      subtotal,
      prep: stops[i].prep,
      packaging,
      tax: 0,
      delivery: fee - packaging,
      offers,
      selected,
      unavailable,
      total: subtotal + fee - selected.savings,
    };
  });
  const total = groups.reduce((n, g) => n + g.total, 0);
  const personal = groups.reduce(
    (sum, g) =>
      sum +
      Math.round(
        (g.total *
          g.lines.reduce(
            (n, l) => n + (l.owner === "You" ? l.regular * l.qty : 0),
            0,
          )) /
          g.subtotal,
      ),
    0,
  );
  const shares = { You: personal, Roommate: total - personal };
  const splitItems = groups.flatMap((g) => {
    const weights = g.lines.map(
      (l) => (l.regular - (g.selected.code ? 0 : l.markdown)) * l.qty,
    );
    const amounts = allocate(g.total, weights);
    return g.lines.map((l, i) => ({
      name: l.name,
      amount: amounts[i],
      owner: l.owner,
    }));
  });
  let allocation: { name: string; amount: number }[] | undefined;
  let splitError = "";
  if (cart.split) {
    try {
      const portions = splitBill(
        splitItems.map((i) => i.amount),
        cart.split,
      );
      allocation = cart.split.names.map((name, i) => ({
        name,
        amount: portions[i],
      }));
    } catch (e) {
      splitError = e instanceof Error ? e.message : "Review split";
    }
  }
  const error =
    groups.find((g) => g.unavailable)?.unavailable ||
    route.reason ||
    splitError ||
    (!cart.split &&
      Object.entries(shares).some(
        ([name, n]) => cart.budgets[name] != null && n > cart.budgets[name],
      ) &&
      "Personal budget exceeded") ||
    "";
  return {
    groups,
    choices,
    route,
    total,
    error,
    shares,
    allocation,
    splitItems,
  };
}
export const payments = ["UPI", "Card", "Cash"];
type Bill = ReturnType<typeof quote>;
export type Order = {
  allocation?: Bill["allocation"];
  revised?: string;
  id: string;
  time: number;
  gate: number;
  payment: string;
  route: Bill["route"];
  shares: Bill["shares"];
  total: number;
  groups: (Omit<Bill["groups"][number], "offers"> & {
    status: string;
    delay: number;
  })[];
};
export type Catering = {
  id: string;
  name: string;
  date: string;
  total: number;
  jain: number;
  status: "Requested" | "Confirmed";
};
export type History = { orders: Order[]; events: Catering[] };
export function status(
  order: Order,
  group: Order["groups"][number],
  now: number,
) {
  if (group.status !== "Confirmed") return group.status;
  const elapsed = (now - order.time) / 60000;
  const timeline = order.route.timeline.find((t) => t.name === group.name)!;
  return elapsed >= timeline.arrive
    ? "Delivered"
    : elapsed >= timeline.at
      ? "On the way"
      : group.delay
        ? "Delayed"
        : elapsed >= 1
          ? "Preparing"
          : "Confirmed";
}

// Replan uncollected stops after a merchant change. Lock the paid amounts,
// preserve dispatched trips and keep cancelled lines on the receipt.
export function replan(order: Order, now: number) {
  const elapsed = Math.max(0, Math.ceil((now - order.time) / 60000));
  const pending = order.groups.filter(
    (g) =>
      g.status === "Confirmed" &&
      !["On the way", "Delivered"].includes(status(order, g, now)),
  );
  if (!pending.length) return;
  const options = routes(
    pending.map((g) => {
      const source = restaurants.find((r) => r.name === g.name) ?? marketStop;
      return {
        name: g.name,
        lat: source.lat,
        lng: source.lng,
        prep: Math.max(elapsed, g.prep + g.delay),
        load: g.lines.reduce((n, l) => n + l.qty, 0),
        cold: g.lines.some((l) => l.cold),
      };
    }),
    order.gate,
  );
  const preferred = options.find((o) => o.mode === order.route.mode);
  const chosen = preferred && !preferred.reason ? preferred : options[0];
  const retained = order.route.timeline.filter(
    (t) => !pending.some((p) => p.name === t.name),
  );
  order.route = {
    ...chosen,
    fee: order.route.fee,
    timeline: [...retained, ...chosen.timeline],
  };
  order.revised =
    "Updated pickup plan · " +
    chosen.sequence.join(" → ") +
    (preferred?.reason ? " · " + preferred.reason : "");
}
