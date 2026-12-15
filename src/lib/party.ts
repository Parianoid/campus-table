import { dishes, restaurants, type Dish } from "./campus";
import { options } from "./options";
import { products } from "./products";
import { routes, marketStop } from "./routing";

export const diets = ["Any", "Vegetarian", "No onion or garlic", "Jain"] as const;
export type Diet = (typeof diets)[number];
export type Member = {
  id: string;
  name: string;
  diet: Diet;
  budget: number | null;
  ready: boolean;
  revision: number;
  seen: number;
};
export type Line = {
  id: string;
  member: string;
  dish: string;
  prep: string;
  extra?: number;
  note: string;
  quantity: number;
};
export type Basket = Record<string, number>;
export type Party = {
  id: string;
  vendor: string;
  host: string;
  members: Member[];
  lines: Line[];
  grocery: Basket;
  mode: number;
  gate?: number;
  receipt?: Receipt;
  revision: number;
  deadline: number;
};
export type Receipt = {
  id: string;
  total: number;
  food: number;
  grocery: number;
  fees: number;
  packs: { label: string; items: string }[];
  batches: { label: string; quantity: number }[];
  stops: string[];
  eta: number;
  payout: number[];
  mode: string;
  groceries: { name: string; quantity: number }[];
  shares: { name: string; amount: number }[];
};
export type RoomResult =
  | { party: Party; member: string; now: number }
  | { invite: { vendor: string; closed: boolean; gate: number } }
  | { left: true };

export function groceryItems(basket: Basket) {
  return products.flatMap((product) =>
    basket[product.id] ? [{ ...product, quantity: basket[product.id] }] : [],
  );
}

export function preparations(dish: Dish) {
  const choice = options(dish).find((field) => field.label === "Preparation");
  return choice ? Object.keys(choice.options) : ["Regular"];
}
export function eligible(dish: Dish, prep: string, diet: Diet) {
  if (diet === "Any") return true;
  if (!dish.veg) return false;
  if (diet === "Vegetarian") return true;
  return prep.split(" · ")[0] === diet;
}
export function partyDish(id: string) {
  const dish = dishes.find((item) => item.id === id);
  if (!dish) throw new Error("This dish is unavailable.");
  return dish;
}
export function partyPrice(dish: Dish) {
  return dish.offer ?? dish.price;
}

export function lineTotal(line: Line) {
  return (partyPrice(partyDish(line.dish)) + (line.extra ?? 0)) * line.quantity;
}
export function partyBill(party: Party) {
  const food = party.lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const market = groceryItems(party.grocery);
  const grocery = market.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const stops = restaurants.flatMap(({ name, lat, lng, prep }) => {
    const lines = party.lines.filter((line) => partyDish(line.dish).vendor === name);
    if (!lines.length) return [];
    return [
      {
        name,
        lat,
        lng,
        prep,
        load: lines.reduce((s, line) => s + line.quantity, 0),
        cold: lines.some((line) => /ice cream|shake|cold coffee/i.test(partyDish(line.dish).name)),
      },
    ];
  });
  if (grocery) stops.push({ ...marketStop, load: market.reduce((s, item) => s + item.quantity, 0) });
  const options = !stops.length ? [] : routes(stops, party.gate);
  const route = options[party.mode];
  const fees = route?.fee ?? 0;
  // Split the fee in proportion to each person's basket. Rounding cumulative
  // shares keeps the sum exact to one paisa, even for uneven group sizes.
  const previous = { subtotal: 0, fee: 0 };
  const shares = party.members.map((member) => {
    const subtotal = party.lines
      .filter((line) => line.member === member.id)
      .reduce((sum, line) => sum + lineTotal(line), 0);
    const purchases = subtotal + (member.id === party.host ? grocery : 0);
    previous.subtotal += purchases;
    const cumulativeFee = food + grocery ? Math.round((fees * previous.subtotal) / (food + grocery)) : 0;
    const fee = cumulativeFee - previous.fee;
    previous.fee = cumulativeFee;
    const amount = purchases + fee;
    return {
      name: member.name,
      id: member.id,
      subtotal,
      fee,
      amount,
      over: member.budget !== null && amount > member.budget,
    };
  });
  return { food, grocery, fees, shares, total: food + grocery + fees, options, route, stops };
}

export function batchesFor(party: Party) {
  const batches = new Map<string, number>();
  for (const line of party.lines) {
    const dish = partyDish(line.dish);
    const label = [dish.vendor, dish.name, dish.portion, line.prep, line.note].filter(Boolean).join(" · ");
    batches.set(label, (batches.get(label) ?? 0) + line.quantity);
  }
  return [...batches].map(([label, quantity]) => ({ label, quantity }));
}

export function packsFor(party: Party) {
  return party.members.flatMap((member, index) =>
    party.lines
      .filter((line) => line.member === member.id)
      .flatMap((line, lineIndex) => {
        const dish = partyDish(line.dish);
        return Array.from({ length: line.quantity }, (_, unit) => ({
          label: `${member.name} · ${index + 1}-${lineIndex + 1}-${unit + 1}`,
          items: [dish.vendor, dish.name, dish.portion, line.prep, line.note].filter(Boolean).join(" · "),
        }));
      }),
  );
}
