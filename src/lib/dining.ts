import { dishes, restaurants, money } from "./campus";
import { extras } from "./options";
import { ist } from "./coupons";

export type Meal = {
  id: string;
  qty: number;
  picks?: string[];
  note?: string;
  owners?: string[];
};
export type DiningContext = {
  time: number;
  guests: number;
  booked?: boolean;
  student?: boolean;
  birthday?: boolean;
  method?: string;
  code?: string;
  tip?: number;
  manual?: number;
};
export const methods = ["UPI", "Card", "Cash"];
export function requireDining(
  condition: unknown,
  message: string,
): asserts condition {
  if (!condition) throw new DiningError(message);
}
export class DiningError extends Error {}
const index = new Map(dishes.map((d) => [d.id, d]));
export function food(slug: string, id: string) {
  const d = index.get(id);
  requireDining(
    d && d.vendor === restaurants.find((r) => r.slug === slug)?.name,
    "Dish unavailable at this branch",
  );
  return d;
}
export function serving(slug: string, l: Meal) {
  const d = food(slug, l.id);
  requireDining(
    Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 32,
    "Invalid quantity",
  );
  requireDining(!l.picks || Array.isArray(l.picks), "Check selections");
  let add = 0;
  if (l.picks)
    try {
      add = extras(d, l.picks);
    } catch {
      throw new DiningError("Check customization choices");
    }
  return {
    price: (d.price + add) * l.qty,
    food: !/(beverage|tea|coffee|milkshake|juice|lassi|drink|add-on)/i.test(
      d.kind,
    ),
    name: d.name,
  };
}
const deals = [
  ["TABLE10", "10% off the bill", 10, 200, 200],
  ["FOOD20", "20% off food · excludes drinks & add-ons", 20, 450, 350],
  ["BOOK30", "30% off reserved tables", 30, 500, 500],
  ["CLASS25", "25% with student ID", 25, 250, 250],
  ["LUNCH", "22% weekday lunch · noon to 3 pm", 22, 300, 350],
  ["EARLY", "18% early dinner · 5–7 pm", 18, 250, 280],
  ["BIRTHDAY", "25% birthday celebration", 25, 300, 600],
  ["CREW", "28% for six or more", 28, 900, 900],
  ["SAVE150", "₹150 off with UPI", 0, 650, 150],
  ["HALF", "50% off reserved tables · Card only", 50, 1000, 1000],
] as const;
export function diningOffers(slug: string) {
  return deals
    .filter(
      ([code]) =>
        code !== "HALF" ||
        restaurants.findIndex((r) => r.slug === slug) % 4 === 1,
    )
    .map(([code, title, percent, min, cap]) => ({
      code: code as string,
      title:
        title +
        " · " +
        money(min * 100) +
        " minimum · up to " +
        money(cap * 100),
      percent,
      min: min * 100,
      cap: cap * 100,
    }));
}
export function maxDiscount(slug: string) {
  return Math.max(...diningOffers(slug).map((o) => o.percent));
}

// Largest-remainder allocation with deterministic seat-order tiebreaks.
export function allocate(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  requireDining(
    weights.every((w) => Number.isSafeInteger(w) && w >= 0) &&
      Number.isSafeInteger(total) &&
      total >= 0 &&
      Number.isSafeInteger(sum) &&
      (!total || sum > 0),
    "Check split amounts",
  );
  const numerators = weights.map((w) => BigInt(w) * BigInt(total));
  const divisor = BigInt(sum || 1);
  const amounts = numerators.map((n) => Number(n / divisor));
  const left = total - amounts.reduce((a, b) => a + b, 0);
  numerators
    .map((n, i) => ({ i, f: Number(n % divisor) }))
    .sort((a, b) => b.f - a.f)
    .slice(0, left)
    .forEach(({ i }) => amounts[i]++);
  return amounts;
}
export function diningBill(slug: string, lines: Meal[], ctx: DiningContext) {
  requireDining(
    Number.isInteger(ctx.guests) &&
      ctx.guests >= 1 &&
      ctx.guests <= 32 &&
      Number.isFinite(ctx.time),
    "Check time and guest count",
  );
  const items = lines.map((l) => serving(slug, l));
  if (ctx.manual) {
    requireDining(
      !lines.length &&
        Number.isSafeInteger(ctx.manual) &&
        ctx.manual > 0 &&
        ctx.manual <= 100000000,
      "Invalid bill",
    );
    items.push({ price: ctx.manual, food: false, name: "Restaurant bill" });
  }
  const prices = items.map((i) => i.price);
  const subtotal = prices.reduce((a, b) => a + b, 0);
  const date = ist(ctx.time),
    hour = date.getUTCHours();
  const offers = diningOffers(slug)
    .map((o) => {
      const eligible = items.map((i) =>
        o.code === "FOOD20" && !i.food ? 0 : i.price,
      );
      const base = eligible.reduce((a, b) => a + b, 0);
      let reason = "";
      if (o.code === "FOOD20" && ctx.manual) reason = "Needs an itemized bill";
      else if ((o.code === "BOOK30" || o.code === "HALF") && !ctx.booked)
        reason = "A reservation is required";
      else if (o.code === "HALF" && ctx.method !== "Card")
        reason = "Card payment only";
      else if (o.code === "CLASS25" && !ctx.student)
        reason = "Confirm student ID";
      else if (
        o.code === "LUNCH" &&
        (hour < 12 || hour >= 15 || [0, 6].includes(date.getUTCDay()))
      )
        reason = "Weekdays noon–3 pm IST";
      else if (o.code === "EARLY" && (hour < 17 || hour >= 19))
        reason = "5–7 pm IST";
      else if (o.code === "BIRTHDAY" && !ctx.birthday)
        reason = "Select birthday celebration";
      else if (o.code === "CREW" && ctx.guests < 6)
        reason = "At least six diners";
      else if (o.code === "SAVE150" && ctx.method !== "UPI")
        reason = "UPI only";
      if (!reason && base < o.min)
        reason = "Add " + money(o.min - base) + " in qualifying items";
      const savings = reason
        ? 0
        : Math.min(
            o.cap,
            o.percent ? Math.round((base * o.percent) / 100) : o.cap,
          );
      return { ...o, reason, savings, eligible };
    })
    .sort((a, b) => b.savings - a.savings);
  const selected = offers.find(
    (o) => !o.reason && (ctx.code === undefined || o.code === ctx.code),
  );
  const discount = selected?.savings ?? 0;
  const reductions = allocate(discount, selected?.eligible ?? prices);
  const net = prices.map((p, i) => p - reductions[i]);
  const tax = Math.round((subtotal - discount) * 0.05);
  const tip = ctx.tip ?? 0;
  requireDining(
    Number.isInteger(tip) && tip >= 0 && tip <= 1000000,
    "Check tip",
  );
  const charges = allocate(tax + (subtotal ? tip : 0), net);
  const amounts = net.map((n, i) => n + charges[i]);
  return {
    total: amounts.reduce((a, b) => a + b, 0),
    subtotal,
    discount,
    tax,
    tip,
    code: selected?.code ?? "",
    amounts,
    offers,
  };
}

export const splitModes = [
  "Equal",
  "Item-wise",
  "Percentage",
  "Custom",
  "Host pays",
] as const;
export type Split = {
  mode: (typeof splitModes)[number];
  names: string[];
  values: number[];
  owners: string[][];
  caps: (number | null)[];
  sponsor: number;
};
export function newSplit(names: string[]): Split {
  return { mode: "Equal", names, values: [], owners: [], caps: [], sponsor: 0 };
}
export function splitBill(amounts: number[], s: Split) {
  const { names, mode, values, owners, caps, sponsor } = s;
  const total = amounts.reduce((a, b) => a + b, 0);
  requireDining(
    Array.isArray(names) &&
      names.length >= 1 &&
      names.length <= 32 &&
      new Set(names).size === names.length &&
      names.every((n) => typeof n === "string" && n.trim() && n.length <= 35) &&
      splitModes.includes(mode),
    "Give each guest a distinct name",
  );
  requireDining(
    Array.isArray(values) && Array.isArray(owners) && Array.isArray(caps),
    "Check the bill split",
  );
  let shares = names.map(() => 0);
  if (mode === "Equal")
    shares = allocate(
      total,
      names.map(() => 1),
    );
  if (mode === "Host pays") shares[0] = total;
  if (mode === "Item-wise") {
    amounts.forEach((amt, i) => {
      const people = owners[i] ?? names;
      requireDining(
        Array.isArray(people) &&
          people.length > 0 &&
          people.every((n) => names.includes(n)),
        "Assign every item to a diner",
      );
      const part = allocate(
        amt,
        names.map((n) => Number(people.includes(n))),
      );
      shares = shares.map((v, j) => v + part[j]);
    });
  }
  if (mode === "Custom" || mode === "Percentage") {
    const weights = names.map((_, i) => values[i] ?? 0);
    requireDining(
      weights.reduce((a, b) => a + b, 0) ===
        (mode === "Custom" ? total : 10000),
      mode === "Custom"
        ? "Amounts must add to " + money(total)
        : "Percentages must total 100%",
    );
    shares = allocate(total, weights);
  }
  if (sponsor) {
    requireDining(
      Number.isSafeInteger(sponsor) &&
        sponsor > 0 &&
        sponsor <= total - shares[0],
      "Host contribution exceeds guest shares",
    );
    const cuts = allocate(
      sponsor,
      shares.map((v, i) => (i ? v : 0)),
    );
    shares = shares.map((v, i) => (i ? v - cuts[i] : v + sponsor));
  }
  shares.forEach((v, i) =>
    requireDining(
      caps[i] == null || (Number.isSafeInteger(caps[i]) && v <= caps[i]!),
      names[i] + " exceeds their cap",
    ),
  );
  return shares;
}
