export const minute = 60_000;
export const day = 1440 * minute;
const offset = 330 * minute;
export const midnight = (time: number) => Math.floor((time + offset) / day) * day - offset;
export const special = (time: number) =>
  [
    "Methi paneer",
    "Bhindi masala",
    "Palak corn",
    "Capsicum paneer",
    "Tori masala",
    "Matar paneer",
    "Beans poriyal",
  ][new Date(time + offset).getUTCDay()];

export const tiers = [
  {
    id: "mini",
    name: "Mini thali",
    price: 6900,
    pass: 96000,
    photo: "small",
    detail: "2 rotis, one sabzi, dal, a small serving of rice and pickle",
  },
  {
    id: "large",
    name: "Large thali",
    price: 8200,
    pass: 114000,
    photo: "large",
    detail: "3 rotis, two sabzis, dal, rice, salad and pickle",
  },
  {
    id: "deluxe",
    name: "Deluxe thali",
    price: 10900,
    pass: 150000,
    photo: "deluxe",
    detail: "2 rotis or naan, paneer, seasonal sabzi, dal, rice, curd, salad and dessert",
  },
];

export const canteens = [
  { campus: "MPSTME", name: "Main canteen", open: 8, close: 19 },
  { campus: "MPSTME", name: "Courtyard café", open: 9, close: 17 },
  { campus: "Juhu", name: "Student centre", open: 8, close: 18 },
];

export type Dish = {
  id: string;
  name: string;
  price: number;
  category: string;
  station: string;
  photo: string;
  detail: string;
  minutes: number;
  choices: string[];
  options: string[];
  stock: number;
  parts?: string[];
};
const regular = ["Regular veg"];
const onion = [...regular, "No onion or garlic"];
const jain = [...onion, "Jain"];
const spice = ["Medium", "Mild", "Spicy"];
const butter = ["Standard butter", "Less butter", "Extra butter"];
const sugar = ["Standard sugar", "Less sugar", "No sugar"];
function dish(
  id: string,
  name: string,
  rupees: number,
  detail: string,
  category: string,
  station: string,
  minutes: number,
  choices = regular,
  options: string[] = [],
  photo = id,
  stock = 25,
): Dish {
  return {
    id,
    name,
    price: rupees * 100,
    detail,
    category,
    station,
    minutes,
    choices,
    options,
    photo,
    stock,
  };
}
const menu: Dish[] = [
  dish(
    "sandwich",
    "Bombay sandwich",
    70,
    "2 grilled triangles with green chutney",
    "Snacks",
    "Grill",
    7,
    jain,
    butter,
  ),
  dish(
    "pav",
    "Pav bhaji",
    80,
    "2 buttered pav with vegetable mash",
    "Snacks",
    "Grill",
    9,
    jain,
    butter,
    "/food/pav-bhaji.jpg",
  ),
  dish(
    "vadapav",
    "Vada pav",
    25,
    "1 bun with potato fritter and dry chutney",
    "Snacks",
    "Fryer",
    5,
    onion,
    spice,
  ),
  dish("samosa", "Samosa", 20, "1 spiced potato pastry", "Snacks", "Fryer", 5),
  dish("fries", "French fries", 55, "120 g with tomato ketchup", "Snacks", "Fryer", 7, regular, [
    "Plain",
    "Peri peri",
  ]),
  dish(
    "roll",
    "Paneer roll",
    80,
    "1 roll with tikka and peppers",
    "Snacks",
    "Grill",
    9,
    jain,
    spice,
    "/food/roll.jpg",
  ),
  dish(
    "toast",
    "Cheese toast sandwich",
    75,
    "2 triangles of melted cheese toast",
    "Snacks",
    "Grill",
    7,
    regular,
    butter,
  ),
  dish("cold", "Cold coffee", 50, "250 ml of chilled milk and coffee", "Drinks", "Drinks", 4, regular, sugar),
  dish("coffee", "Filter coffee", 25, "120 ml with hot milk", "Drinks", "Drinks", 3, regular, sugar),
  dish("tea", "Masala tea", 15, "120 ml with cardamom and ginger", "Drinks", "Drinks", 3, regular, sugar),
  dish("lassi", "Lassi", 40, "200 ml of whipped curd", "Drinks", "Drinks", 4, regular, ["Sweet", "Salted"]),
  dish("juice", "Orange juice", 55, "200 ml, freshly pressed", "Drinks", "Drinks", 5, regular, [
    "Ice",
    "No ice",
  ]),
  dish("shake", "Strawberry milkshake", 70, "250 ml with vanilla ice cream", "Drinks", "Drinks", 5),
  dish("gulab", "Gulab jamun", 35, "2 pieces in cardamom syrup", "Dessert", "Dessert", 3),
  dish("idli", "Idli sambar", 40, "2 steamed rice cakes and sambar", "Breakfast", "South Indian", 6, jain, [
    "Extra chutney",
  ]),
  dish("vada", "Medu vada", 45, "2 lentil fritters with coconut chutney", "Breakfast", "Fryer", 7, onion),
  dish("poha", "Poha", 35, "1 bowl with peanuts and lime", "Breakfast", "Hot meals", 6, jain, spice),
  dish("upma", "Upma", 35, "1 bowl of savoury semolina", "Breakfast", "Hot meals", 6, onion),
  dish(
    "dosa",
    "Masala dosa",
    60,
    "1 crisp dosa with potato masala",
    "Breakfast",
    "South Indian",
    10,
    onion,
    butter,
  ),
  dish(
    "paneer",
    "Paneer Peshawari",
    95,
    "1 bowl with spiced tomato gravy",
    "Mains",
    "Hot meals",
    12,
    jain,
    spice,
    "/food/paneer.jpg",
  ),
  dish("dal", "Dal fry", 50, "1 bowl of tempered yellow dal", "Mains", "Hot meals", 8, jain, spice),
  dish("roti", "Roti", 10, "1 whole wheat flatbread", "Mains", "Grill", 5, regular, ["Plain", "With ghee"]),
  dish("rice", "Steamed rice", 35, "1 bowl of long-grain rice", "Mains", "Hot meals", 5),
  dish("fried", "Veg fried rice", 80, "1 bowl with wok-tossed vegetables", "Mains", "Wok", 10, jain, spice),
  dish("noodles", "Hakka noodles", 85, "1 bowl with peppers and cabbage", "Mains", "Wok", 10, jain, spice),
  ...tiers.map((t) =>
    dish(
      t.id,
      t.name,
      t.price / 100,
      t.detail,
      "Thalis",
      "Thali",
      12,
      jain,
      t.id === "deluxe" ? ["2 rotis", "Naan"] : [],
      t.photo,
    ),
  ),
];
function combo(id: string, name: string, parts: string[], price: number): Dish {
  const items = parts.map((key) => menu.find((item) => item.id === key)!);
  return {
    ...dish(
      id,
      name,
      price,
      items.map((item) => item.name).join(" + "),
      "Combos",
      "Packing",
      2,
      regular,
      [],
      items[0].photo,
    ),
    parts,
  };
}
export const catalogue = [
  ...menu,
  combo("break", "Class break combo", ["sandwich", "cold"], 105),
  combo("south", "Dosa & coffee", ["dosa", "coffee"], 75),
  combo("lunch", "Paneer lunch", ["paneer", "roti", "roti", "rice"], 130),
];

export function findDish(id: string) {
  const result = catalogue.find((item) => item.id === id);
  if (!result) throw new PickupError("Choose a current menu item.");
  return result;
}
const sharedPhotos: Record<string, string> = {
  vadapav: "pav",
  tea: "chai",
  cold: "mocha",
  sandwich: "toastie",
  toast: "sandwich",
  roti: "naan",
  fried: "friedrice",
};
export function photo({ photo }: Dish) {
  if (photo.startsWith("/")) return photo;
  if (["poha", "fries", "small", "large", "deluxe", "upma"].includes(photo))
    return "/pickup/" + photo + ".webp";
  return "/catalogue/" + (sharedPhotos[photo] ?? photo) + ".webp";
}
export const serves = (canteen: number, item: Dish) =>
  canteen !== 1 || ["Snacks", "Drinks", "Dessert"].includes(item.category) || item.id === "break";

export type Line = { item: string; prep: string; option: string; note: string; count: number };
export type Pack = Line & { ready: boolean };
export type Status =
  "Confirmed" | "Preparing" | "Delayed" | "Ready for pickup" | "Collected" | "Expired" | "Cancelled";
export type Ticket = {
  id: string;
  name: string;
  slot: number;
  canteen: number;
  lines: Line[];
  packs: Pack[];
  status: Status;
  code: string;
  passId?: string;
  total: number;
  saved: number;
  payment: string;
};
export type Pass = { id: string; tier: string; start: number; expires: number };
export type Load = {
  slot: number;
  canteen: number;
  items: Record<string, number>;
  stations: Record<string, number>;
};
export type Snapshot = {
  now: number;
  tickets: Ticket[];
  loads: Load[];
  pass?: Pass;
  staff: boolean;
  canUnlock: boolean;
};
export class PickupError extends Error {}
export const active = (ticket: Ticket) => !["Collected", "Cancelled", "Expired"].includes(ticket.status);
export function balance(tickets: Ticket[], pass: Pass | undefined, now: number) {
  const paid = tickets.filter((t) => pass && t.passId === pass.id);
  const used = paid.filter((t) => t.status === "Collected").length;
  const held = paid.filter(active).length;
  return { used, held, available: pass && pass.expires > now ? 15 - used - held : 0 };
}
export function quote(lines: Line[], benefit: string, tier?: string) {
  const subtotal = lines.reduce((n, line) => n + findDish(line.item).price * line.count, 0);
  const covered = tiers.find((t) => t.id === tier && lines.some((line) => line.item === tier));
  const saved =
    benefit === "Pass" && covered
      ? covered.price
      : benefit === "CAMPUS10" && subtotal >= 15000
        ? Math.min(3000, subtotal / 10)
        : 0;
  return { subtotal, saved, total: subtotal - saved };
}
export function splitLines(lines: Line[]) {
  return lines.flatMap((line) =>
    (findDish(line.item).parts ?? [line.item]).map((item) => ({ ...line, item, ready: false })),
  );
}
export function loadOf(ticket: Ticket): Load {
  const load: Load = { slot: ticket.slot, canteen: ticket.canteen, items: {}, stations: {} };
  for (const pack of ticket.packs) {
    const { station } = findDish(pack.item);
    load.items[pack.item] = (load.items[pack.item] || 0) + pack.count;
    if (!pack.ready) load.stations[station] = (load.stations[station] || 0) + pack.count;
  }
  return load;
}

// Slots start after opening prep and finish at closing, on a 15 minute India-time grid.
export function times(now: number, canteen: number, lines: Line[], loads: Load[]) {
  const place = canteens[canteen];
  if (!place || !lines.length) return [];
  const packs = splitLines(lines);
  const requested = new Map<string, number>();
  for (const p of packs) requested.set(p.item, (requested.get(p.item) || 0) + p.count);
  const prep =
    Math.max(...packs.map((p) => findDish(p.item).minutes)) +
    (lines.some((l) => findDish(l.item).parts) ? 2 : 0);
  const local = loads.filter((load) => load.canteen === canteen);
  const options: number[] = [];
  for (let date = midnight(now); date <= midnight(now) + day; date += day) {
    const bookings = local.filter((load) => midnight(load.slot) === date);
    const enough = [...requested].every(
      ([id, count]) => bookings.reduce((n, b) => n + (b.items[id] || 0), count) <= findDish(id).stock,
    );
    if (!enough) continue;
    const open = date + place.open * 60 * minute;
    const close = date + place.close * 60 * minute;
    for (let slot = open + 15 * minute; slot <= close; slot += 15 * minute) {
      if (slot < Math.max(open, now) + prep * minute) continue;
      const competing = bookings.filter((b) => b.slot === slot);
      if (competing.length >= 6) continue;
      const stations: Record<string, number> = {};
      for (const pack of packs) {
        const station = findDish(pack.item).station;
        stations[station] = (stations[station] || 0) + pack.count;
      }
      if (
        Object.entries(stations).some(
          ([key, count]) => competing.reduce((n, b) => n + (b.stations[key] || 0), count) > 10,
        )
      )
        continue;
      const backlog = bookings
        .filter((b) => b.slot <= slot && b.slot >= now - 15 * minute)
        .reduce((sum, b) => sum + Object.keys(stations).reduce((n, key) => n + (b.stations[key] || 0), 0), 0);
      if (slot >= now + (prep + Math.min(25, backlog * 2)) * minute) options.push(slot);
    }
  }
  return options;
}
