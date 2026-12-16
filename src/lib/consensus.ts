import {
  venues,
  areas,
  originFor,
  distance,
  menuFor,
  atTime,
  type Venue,
} from "./venues";
import {
  seats,
  slots,
  stateAt,
  day,
  hour,
  oneDay,
  type Booking,
  type Space,
} from "./reserve";
import { diningBill } from "./dining";

export const diets = ["Any", "Vegetarian", "Non-vegetarian", "Jain", "Vegan"];
export const zones = ["Any", "Indoor", "Window", "Outdoor", "Booth", "Private"];
export const windows = Array.from(
  { length: 33 },
  (_, i) =>
    String(7 + Math.floor(i / 2)).padStart(2, "0") +
    ":" +
    (i % 2 ? "30" : "00"),
);
export const initialChoice = {
  name: "",
  max: 40000,
  diet: "Vegetarian",
  area: "Campus",
  km: 30,
  zone: "Any",
  from: "18:00",
  until: "21:00",
  cuisines: [] as string[],
  places: [] as string[],
};
export type Choice = typeof initialChoice;
type Member = {
  owner: string;
  pref: Choice;
  votes: string[];
  going: boolean;
  revision: number;
};
export type Circle = {
  date: string;
  members: Member[];
  events: string[];
  chosen: string;
  booking: string;
  revision: number;
};
export type Command = {
  action: string;
  choice?: Choice;
  slug?: string;
  votes?: string[];
  date?: string;
  going?: boolean;
  revision?: number;
  booking?: string;
};
export class GroupError extends Error {}
function check(x: unknown, msg = "Check your preferences."): asserts x {
  if (!x) throw new GroupError(msg);
}
function valid(p?: Choice): Choice {
  check(
    p && typeof p.name === "string" && p.name.trim() && p.name.length <= 30,
    "Enter a short display name.",
  );
  check(
    Number.isInteger(p.max) &&
      p.max >= 100 &&
      p.max <= 1000000 &&
      diets.includes(p.diet) &&
      zones.includes(p.zone) &&
      ["Campus", ...areas].includes(p.area) &&
      Number.isInteger(p.km) &&
      p.km >= 1 &&
      p.km <= 80,
  );
  check(
    windows.includes(p.from) && windows.includes(p.until) && p.from <= p.until,
    "Check your arrival window.",
  );
  for (const [list, options] of [
    [p.cuisines, venues.map((v) => v.cuisine)],
    [p.places, areas],
  ])
    check(
      Array.isArray(list) &&
        list.length <= options.length &&
        list.every((v) => options.includes(v)),
    );
  const { max, diet, area, km, zone, from, until, cuisines, places } = p;
  return {
    name: p.name.trim(),
    max,
    diet,
    area,
    km,
    zone,
    from,
    until,
    cuisines,
    places,
  };
}
const catalogue = new Map(
  venues.map((v) => [
    v.slug,
    menuFor(v)
      .filter(
        (d) =>
          !/(Beverages|Sides|Add-ons|Breads|Desserts|Milkshakes|coffee|juices|Lassi)/i.test(
            d.kind,
          ) &&
          d.stock > 0 &&
          !d.components?.some((c) => c.stock < 1),
      )
      .sort((a, b) => a.price - b.price),
  ]),
);
export function match(
  v: Venue,
  people: Choice[],
  date: string,
  now: number,
  busy: Space[] = [],
) {
  const distances = people.map((p) => distance(v, originFor(p.area)));
  if (people.some((p, i) => p.km < distances[i]))
    return { reason: "Outside a travel limit" };
  const n = people.length;
  const tables = seats(v.slug).filter(
    (t) =>
      t.capacity >= n &&
      people.every((p) => p.zone === "Any" || p.zone === t.zone),
  );
  if (!tables.length) return { reason: "No suitable seating" };
  const choices = people.map((p) =>
    catalogue
      .get(v.slug)!
      .filter(
        (d) =>
          p.diet === "Any" ||
          (p.diet === "Vegan"
            ? d.vegan && d.veg
            : p.diet === "Jain"
              ? d.jain && d.veg
              : p.diet === "Vegetarian"
                ? d.veg
                : !d.veg),
      ),
  );
  if (choices.some((l) => !l.length))
    return { reason: "Missing a dietary match" };
  // No campaign discounts a qualifying dish by more than half.
  if (choices.some((l, i) => Math.floor(l[0].price / 2) > people[i].max))
    return { reason: "No suggested basket fits every limit" };
  const times = slots(v.slug, date, now).filter(
    (t) =>
      people.every((p) => p.from <= hour(t) && hour(t) <= p.until) &&
      tables.some((a) => stateAt(a, t, n, busy) === "Available"),
  );
  if (!times.length)
    return { reason: "No shared arrival time with a free table" };
  const affinity = people.reduce(
    (s, p) =>
      s +
      Number(p.places.includes(v.area)) +
      Number(p.cuisines.includes(v.cuisine)),
    0,
  );
  // Sample each distinct promotion window. A larger dish may unlock a minimum spend.
  const periods = new Set<string>();
  for (const time of times) {
    const period =
      hour(time) >= "12:00" && hour(time) < "15:00"
        ? "lunch"
        : hour(time) >= "17:00" && hour(time) < "19:00"
          ? "early"
          : "base";
    if (periods.has(period)) continue;
    periods.add(period);
    const first = choices.map((list) => list[0]);
    const baskets = [
      first,
      ...choices.flatMap((list, i) =>
        list.slice(1).map((d) => first.map((a, j) => (i === j ? d : a))),
      ),
    ];
    for (const basket of baskets) {
      if (
        basket.some((d) => basket.filter((x) => x.id === d.id).length > d.stock)
      )
        continue;
      for (const method of ["UPI", "Card"]) {
        const bill = diningBill(
          v.slug,
          basket.map((d) => ({ id: d.id, qty: 1 })),
          { time, guests: n, booked: true, method },
        );
        if (bill.amounts.some((amount, i) => amount > people[i].max)) continue;
        return {
          time,
          affinity,
          method,
          total: bill.total,
          code: bill.code,
          discount: bill.discount,
          shares: basket.map((d, i) => ({
            name: people[i].name,
            dish: (people[i].diet === "Jain" ? "Jain · " : "") + d.name,
            amount: bill.amounts[i],
            km: distances[i],
          })),
        };
      }
    }
  }
  return { reason: "No suggested basket fits every limit" };
}
export const emptyCircle = (): Circle => ({
  date: "",
  members: [],
  events: [],
  chosen: "",
  booking: "",
  revision: 0,
});
export function consensus(
  s: Circle,
  owner: string,
  c: Command,
  now: number,
  busy: Record<string, Space[]>,
  reservation?: Booking,
) {
  let me = s.members.find((m) => m.owner === owner);
  const host = s.members[0]?.owner === owner;
  const notify = (event: string) => {
    s.events = [event, ...s.events].slice(0, 12);
    s.revision++;
  };
  const setDate = () => {
    check(
      typeof c.date === "string" &&
        Number.isFinite(atTime(c.date, "12:00")) &&
        day(atTime(c.date, "12:00")) === c.date &&
        c.date >= day(now) &&
        c.date <= day(now + 30 * oneDay),
      "Choose a date within 30 days.",
    );
    s.date = c.date;
    s.chosen = "";
  };
  if (!s.date) {
    check(c.action === "create", "Invitation not found.");
    setDate();
  }
  if (
    s.booking &&
    (!reservation ||
      reservation.status === "Cancelled" ||
      reservation.status === "Missed")
  ) {
    s.booking = "";
    s.chosen = "";
    notify("Reservation no longer active");
  }
  if (!me && c.action === "read")
    return { preview: true as const, date: s.date, count: s.members.length };
  if (c.action === "create" || c.action === "join" || c.action === "edit") {
    check(!s.booking, "This plan is already booked.");
    const pref = valid(c.choice);
    check(
      !s.members.some(
        (m) =>
          m !== me && m.pref.name.toLowerCase() === pref.name.toLowerCase(),
      ),
      "Choose a distinct name.",
    );
    if (me) {
      check(
        c.action === "edit" && me.revision === c.revision,
        "Refresh this plan before changing it.",
      );
      me.pref = pref;
      me.revision++;
      notify(pref.name + " updated preferences");
    } else {
      check(
        s.members.length < 8 &&
          (c.action === "create") === !s.members.length &&
          c.action !== "edit",
        "This plan cannot accept another member.",
      );
      me = { owner, pref, going: false, revision: 0, votes: [] };
      s.members.push(me);
      notify(pref.name + " joined");
    }
    s.chosen = "";
  }
  check(me, "Join this group first.");
  if (c.action === "date") {
    check(
      host && !s.booking && c.revision === s.revision,
      "Only the host can update an open plan.",
    );
    setDate();
    notify("Dining date changed");
  }
  if (c.action === "attend") {
    check(typeof c.going === "boolean" && me.revision === c.revision);
    me.going = c.going;
    me.revision++;
    notify(
      me.pref.name + (me.going ? " confirmed attendance" : " is undecided"),
    );
  }
  if (c.action === "booked") {
    check(
      host &&
        reservation &&
        reservation.id === c.booking &&
        reservation.slug === s.chosen &&
        reservation.guests === s.members.length &&
        day(reservation.slot) === s.date &&
        s.members.every(
          (m) =>
            hour(reservation.slot) >= m.pref.from &&
            hour(reservation.slot) <= m.pref.until &&
            (m.pref.zone === "Any" ||
              seats(reservation.slug).some(
                (t) => t.id === reservation.seat && t.zone === m.pref.zone,
              )),
        ),
      "This booking differs from the group plan. Review it in Bookings.",
    );
    if (!s.booking) {
      s.booking = reservation.id;
      notify(
        "Table booked at " + venues.find((v) => v.slug === s.chosen)?.name,
      );
    }
  }
  check(
    [
      "read",
      "create",
      "join",
      "edit",
      "vote",
      "select",
      "attend",
      "date",
      "booked",
    ].includes(c.action),
  );
  const rejected: { slug: string; reason: string }[] = [];
  const matches = venues.flatMap((v) => {
    const result = match(
      v,
      s.members.map((m) => m.pref),
      s.date,
      now,
      busy[v.slug],
    );
    if (result.reason !== undefined) {
      rejected.push({ slug: v.slug, reason: result.reason });
      return [];
    }
    return [{ slug: v.slug, ...result, points: 0 }];
  });
  if (c.action === "vote") {
    const votes = c.votes;
    check(
      !s.booking &&
        me.revision === c.revision &&
        Array.isArray(votes) &&
        votes.length <= 3 &&
        new Set(votes).size === votes.length &&
        votes.every((slug) => matches.some((m) => m.slug === slug)),
      "Refresh your shortlist and try again.",
    );
    me.votes = votes;
    me.revision++;
    notify(me.pref.name + " ranked restaurants");
  }
  if (c.action === "select") {
    check(
      host &&
        !s.booking &&
        c.revision === s.revision &&
        matches.some((m) => m.slug === c.slug),
      "Refresh the plan and choose an available match as host.",
    );
    s.chosen = c.slug!;
    notify("Host selected " + venues.find((v) => v.slug === c.slug)?.name);
  }
  for (const m of matches)
    for (const person of s.members) {
      const i = person.votes.indexOf(m.slug);
      if (i >= 0) m.points += 3 - i;
    }
  matches.sort(
    (a, b) =>
      b.points - a.points ||
      b.affinity - a.affinity ||
      a.total - b.total ||
      a.slug.localeCompare(b.slug),
  );
  return {
    preview: false as const,
    date: s.date,
    revision: s.revision,
    me: {
      ...me.pref,
      votes: me.votes,
      going: me.going,
      revision: me.revision,
      host: me === s.members[0],
    },
    members: s.members.map((m) => ({
      name: m.pref.name,
      going: m.going,
      votes: m.votes,
    })),
    events: s.events,
    chosen: s.chosen,
    matches,
    rejected,
    zone: s.members.find((m) => m.pref.zone !== "Any")?.pref.zone,
    booking:
      s.booking && reservation
        ? {
            status: reservation.status,
            slot: reservation.slot,
            seat: reservation.seat,
          }
        : null,
  };
}
export type PlanView = ReturnType<typeof consensus>;
