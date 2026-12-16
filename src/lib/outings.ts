import {
  type Venue,
  venues,
  menuFor,
  distance,
  originFor,
  today,
} from "./venues";
import { diningBill, maxDiscount } from "./dining";
import { open } from "./basket";
import { matches } from "./discovery";
import { hour } from "./reserve";
export const interiors = [0, 4, 24, 1, 8, 2, 13, 14, 20, 18, 25, 3, 22];
export const scene = (n: number) => "/dineout/r" + n + ".webp";
export const front = (v: Venue) =>
  scene(
    v.facilities.includes("Sea view") && venues.indexOf(v) % 3 === 0
      ? 3
      : interiors[venues.indexOf(v) % interiors.length],
  );
export const cuisines = [...new Set(venues.map((v) => v.cuisine))];
export const collections = [
  ["Date night", 18],
  ["College hangouts", 5],
  ["Under ₹500 for two", 17],
  ["Birthday celebrations", 7],
  ["Group outings", 16],
  ["Family dining", 1],
  ["Rooftop restaurants", 3],
  ["Sea-facing restaurants", 3],
  ["Cafés and coffee", 9],
  ["Work-friendly cafés", 13],
  ["Live music", 2],
  ["Buffets", 12],
  ["Fine dining", 6],
  ["Unlimited meals", 15],
  ["Late-night dining", 24],
  ["Jain-friendly restaurants", 14],
  ["Places near campus", 4],
  ["Quick bites between lectures", 8],
] as const;
export const sortLabels = [
  "Recommended",
  "Nearest",
  "Highest rated",
  "Lowest estimated bill",
  "Highest discount",
  "Earliest available",
  "Student value",
];
export const amenities = [
  "Vegetarian",
  "Pure veg",
  "Jain",
  "Vegan",
  "Non-veg",
  "Indoor",
  "Outdoor",
  "Window",
  "Booth",
  "Private",
  "AC",
  "Parking",
  "Accessible",
  "Wi-Fi",
  "Live music",
  "Pet-friendly",
  "Rooftop",
  "Sea view",
  "Buffet",
  "Large groups",
  "Open now",
  "Tables available",
];
export const createFilters = () => ({
  area: "Mumbai",
  q: "",
  date: today(),
  time: "",
  guests: 2,
  person: 5000,
  two: 10000,
  radius: 80,
  rating: 0,
  discount: 0,
  tags: [] as string[],
  cuisine: "",
  sort: 0,
  collection: "",
});
export type Filters = ReturnType<typeof createFilters>;
export type Available = Record<string, number[]>;
const profiles = venues.map((v) => {
  const dishes = menuFor(v).filter((d) => d.stock);
  const cafe = /tea|coffee|café|cafe|bakery/i.test(v.cuisine + " " + v.name);
  const flags = [
    ...v.facilities,
    ...v.seating,
    "Large groups",
    dishes.every((d) => d.veg) && "Pure veg",
    dishes.some((d) => d.veg) && "Vegetarian",
    dishes.some((d) => !d.veg) && "Non-veg",
    dishes.some((d) => d.jain) && "Jain",
    dishes.some((d) => d.vegan) && "Vegan",
  ];
  const f = (s: string) => flags.includes(s);
  const sets = [
    v.diningRating >= 4.3 && f("Window"),
    v.priceForTwo <= 70000 && v.distance < 10,
    v.priceForTwo < 50000,
    f("Private") || f("Live music"),
    f("Outdoor") || f("Private"),
    f("Accessible") && f("Parking"),
    f("Rooftop"),
    f("Sea view"),
    cafe,
    cafe && f("Wi-Fi"),
    f("Live music"),
    f("Buffet"),
    v.priceForTwo >= 160000,
    f("Buffet"),
    v.close === 24,
    f("Jain"),
    v.distance <= 3,
    v.prep <= 12 && v.distance < 6,
  ];
  return {
    v,
    flags,
    sets,
    search: [
      v.name,
      v.area,
      v.address,
      v.cuisine,
      ...dishes.map((d) => d.name),
    ].join(" "),
    discount: maxDiscount(v.slug),
  };
});
export function results(f: Filters, available: Available, now: number) {
  const p = originFor(f.area),
    collection = collections.findIndex(([label]) => label === f.collection);
  return profiles
    .flatMap(({ v, flags, sets, search, discount }) => {
      const km = distance(v, p),
        times = available[v.slug] ?? [];
      if (
        (f.area !== "Mumbai" && v.area !== f.area) ||
        km > f.radius ||
        v.diningRating < f.rating ||
        v.priceForTwo > Math.min(f.person * 200, f.two * 100) ||
        discount < f.discount ||
        (f.cuisine && f.cuisine !== v.cuisine) ||
        !matches(f.q, search) ||
        (collection !== -1 && !sets[collection]) ||
        (f.time && !times.some((t) => hour(t) === f.time))
      )
        return [];
      if (
        (f.collection === "New openings" && !v.recent) ||
        (f.collection === "Trending" && v.diningRating < 4.4)
      )
        return [];
      if (
        f.tags.some((t) =>
          t === "Open now"
            ? !open(v, now)
            : t === "Tables available"
              ? !times.length
              : !flags.includes(t),
        )
      )
        return [];
      const estimate = diningBill(v.slug, [], {
        manual: Math.round((v.priceForTwo * f.guests) / 2),
        time: times[0] ?? now,
        guests: f.guests,
        student: f.collection === "Student specials",
        booked: true,
        method: "Card",
      });
      const rank = [
        -v.diningRating + km * 0.04 - (times.length ? 0.5 : 0),
        km,
        -v.diningRating,
        estimate.total,
        -discount,
        times[0] ?? Infinity,
        estimate.total / v.diningRating,
      ][f.sort];
      return [{ v, km, times, discount, estimate, rank }];
    })
    .sort((a, b) => a.rank - b.rank);
}
export type Listing = ReturnType<typeof results>[number];
