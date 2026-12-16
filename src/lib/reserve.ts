import { venues } from "./venues";
export const minute = 60000,
  duration = 90 * minute,
  oneDay = 1440 * minute,
  holdLength = 4 * minute;
const local = (time: number) => new Date(time + 330 * minute).toISOString();
export const day = (time: number) => local(time).slice(0, 10);
export const hour = (time: number) => local(time).slice(11, 16);
export const dateLabel = (time: number) =>
  new Date(time).toLocaleDateString("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  });
export const meal = (time: number) => {
  const h = Number(hour(time).slice(0, 2));
  return h < 11 ? "Breakfast" : h < 12 ? "Brunch" : h < 17 ? "Lunch" : "Dinner";
};
export const occasions = [
  "Everyday dining",
  "Birthday",
  "Anniversary",
  "Corporate meal",
  "Club outing",
  "Family gathering",
];
export const requests = [
  "Wheelchair access",
  "High chair",
  "Quiet seating",
  "Jain preparation",
  "No onion or garlic",
  "Vegan choices",
];
export type Seat = {
  id: string;
  zone: string;
  capacity: number;
  x: number;
  y: number;
};
export function venue(slug: string) {
  const item = venues.find((v) => v.slug === slug);
  if (!item) throw new ReservationError("Choose a restaurant.");
  return item;
}
const layouts = [
  [
    [56, 58],
    [165, 58],
    [280, 58],
    [382, 58],
    [56, 191],
    [165, 191],
    [280, 191],
    [382, 191],
  ],
  [
    [60, 49],
    [163, 75],
    [277, 75],
    [379, 49],
    [60, 207],
    [163, 180],
    [277, 180],
    [379, 207],
  ],
  [
    [58, 50],
    [169, 66],
    [280, 50],
    [382, 66],
    [58, 186],
    [169, 205],
    [280, 186],
    [382, 205],
  ],
];
export function seats(slug: string): Seat[] {
  const v = venue(slug);
  const zones = [
    "Window",
    "Window",
    "Indoor",
    "Booth",
    "Indoor",
    "Outdoor",
    "Outdoor",
    "Private",
  ];
  return layouts[v.layout].map(([x, y], i) => ({
    x,
    y,
    id: "T" + (i + 1),
    zone: v.seating.includes(zones[i]) ? zones[i] : "Indoor",
    capacity: [2, 4, 2, 6, 4, 4, 6, 8][i],
  }));
}
export function slots(slug: string, date: string, now: number): number[] {
  const v = venue(slug);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < day(now) ||
    date > day(now + 30 * oneDay)
  )
    return [];
  const midnight = Date.parse(date + "T00:00:00+05:30");
  if (!Number.isFinite(midnight) || day(midnight) !== date) return [];
  const result: number[] = [];
  for (
    let t = midnight + Math.max(7, v.open) * 60 * minute;
    t + duration <= midnight + v.close * 60 * minute;
    t += 30 * minute
  ) {
    if (t > now + 10 * minute) result.push(t);
  }
  return result;
}
export type Booking = {
  id: string;
  slug: string;
  slot: number;
  seat: string;
  guests: number;
  status:
    | "Confirmed"
    | "Accepted"
    | "Waitlisted"
    | "Seated"
    | "Completed"
    | "Cancelled"
    | "Missed";
  name: string;
  occasion: string;
  notes: string;
  offer: string;
  group: string;
  revision: number;
  rating?: number;
  feedback?: string;
};
export type Hold = {
  id: string;
  seat: string;
  slot: number;
  slug: string;
  guests: number;
  expires: number;
  edit: string;
};
export type Space = {
  seat: string;
  slot: number;
  kind: "Held" | "Reserved" | "Unavailable";
};
export type Snapshot = {
  bookings: Booking[];
  spaces: Space[];
  hold?: Hold;
  staff: boolean;
  configured: boolean;
  now: number;
};
export class ReservationError extends Error {}
export const upcoming = (b: Booking) =>
  b.status === "Confirmed" || b.status === "Accepted";
export const occupies = (b: Booking) => upcoming(b) || b.status === "Seated";
export function stateAt(
  seat: Seat,
  time: number,
  guests: number,
  spaces: Space[],
) {
  if (!time || guests > seat.capacity) return "Unavailable";
  return (
    spaces.find((s) => s.seat === seat.id && Math.abs(s.slot - time) < duration)
      ?.kind ?? "Available"
  );
}
