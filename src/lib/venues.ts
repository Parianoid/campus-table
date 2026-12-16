import { restaurants, dishes, type Restaurant } from "./campus";

export type Venue = Restaurant & {
  diningRating: number;
  facilities: string[];
  seating: string[];
  layout: number;
  recent: boolean;
};
export const venues: Venue[] = restaurants.map((r, i) => {
  const full = r.slug === "platform-seven" || i === 0;
  const roof = i % 5 === 2 || i % 11 === 0;
  const outside = full || roof || i % 2 === 0;
  const amenities: Record<string, boolean> = {
    AC: true,
    Parking: i % 3 !== 2,
    Accessible: full || i % 4 !== 1,
    "Wi-Fi": full || i % 3 !== 1,
    "Live music": i % 4 === 0,
    "Pet-friendly": outside && i % 3 !== 2,
    Rooftop: roof,
    "Sea view": ["Juhu", "Bandra"].includes(r.area) && outside,
    Buffet: i % 6 === 3 || i % 9 === 7,
  };
  const areas: Record<string, boolean> = {
    Indoor: true,
    Window: true,
    Outdoor: outside,
    Booth: full || i % 3 !== 2,
    Private: full || i % 3 === 1,
  };
  return {
    ...r,
    layout: i % 3,
    diningRating: Math.min(
      4.9,
      Math.round((r.rating + (((i * 7) % 5) - 2) * 0.1) * 10) / 10,
    ),
    facilities: Object.keys(amenities).filter((k) => amenities[k]),
    seating: Object.keys(areas).filter((k) => areas[k]),
    recent: i % 7 === 3,
  };
});
export const areas = [...new Set(venues.map((v) => v.area))];
export const menuFor = (v: Restaurant) =>
  dishes.filter((d) => d.vendor === v.name);
export const linkTo = (v: Restaurant, section = "") =>
  "/dineout/restaurants/" + v.slug + (section ? "/" + section : "");
export function distance(
  v: Pick<Restaurant, "lat" | "lng">,
  p: Pick<Restaurant, "lat" | "lng">,
) {
  return (
    Math.round(Math.hypot((v.lat - p.lat) * 111, (v.lng - p.lng) * 105) * 10) /
    10
  );
}
export function originFor(area: string) {
  const local = venues.filter((v) => v.area === area);
  if (!local.length) return { lat: 19.1072, lng: 72.837 };
  return {
    lat: local.reduce((s, v) => s + v.lat, 0) / local.length,
    lng: local.reduce((s, v) => s + v.lng, 0) / local.length,
  };
}
export const today = (now = Date.now()) =>
  new Date(now + 19800000).toISOString().slice(0, 10);
export const atTime = (date: string, time: string) =>
  Date.parse(date + "T" + time + ":00+05:30");
export const timeText = (time: number) =>
  new Date(time).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
export const dateText = (time: number) =>
  new Date(time).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
