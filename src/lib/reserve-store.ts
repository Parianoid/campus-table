import {
  createHash,
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import type { NextRequest } from "next/server";
import { transact } from "./db";
import {
  day,
  hour,
  holdLength,
  duration,
  occupies,
  upcoming,
  ReservationError,
  slots,
  seats,
  stateAt,
  venue,
  occasions,
  type Hold,
  type Booking,
  type Space,
  type Snapshot,
} from "./reserve";
import { venues } from "./venues";
import { diningBill } from "./dining";
import { dishes } from "./campus";
import { match, type Circle } from "./consensus";
type Owner = { owner: string };
type BookingRow = Booking & Owner;
type HoldRow = Hold & Owner;
type Block = { slug: string; slot: number; seat: string };
type Ledger = {
  circles?: Record<string, Circle>;
  bookings: BookingRow[];
  holds: HoldRow[];
  blocks: Block[];
  actions: string[];
};
export const emptyLedger = (): Ledger => ({
  bookings: [],
  holds: [],
  blocks: [],
  actions: [],
});
export const key = "dineout:reservations:v1";
export const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export const safeEqual = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
export function pinFor(slug: string): string {
  const env = JSON.parse(process.env.DINEOUT_STAFF_PINS || "{}");
  const pin = env[slug];
  return typeof pin === "string" ? pin : "";
}
export const staffToken = (slug: string, owner: string, expires: number) =>
  expires +
  "." +
  createHmac("sha256", pinFor(slug))
    .update(slug + ":" + owner + ":" + expires)
    .digest("hex");
export function staffAccess(req: NextRequest, slug: string) {
  const device = req.cookies.get("ct-diner")?.value;
  const owner = digest(device || randomUUID());
  const token = req.cookies.get("ct-merchant")?.value || "";
  const expires = Number(token.split(".")[0]);
  const configured = !!pinFor(slug);
  return {
    owner,
    configured,
    staff:
      configured &&
      !!device &&
      expires > Date.now() &&
      safeEqual(token, staffToken(slug, owner, expires)),
  };
}
function publicBooking(b: BookingRow): Booking {
  const { owner, ...item } = b;
  void owner;
  return item;
}
export async function verifyBooking(
  req: NextRequest,
  slug: string,
  id: string,
  group?: string,
): Promise<Booking | null> {
  const { owner } = staffAccess(req, slug);
  return transact(key, emptyLedger(), (s) => {
    expire(s, Date.now());
    const b = s.bookings.find(
      (b) =>
        b.owner === owner &&
        b.slug === slug &&
        b.id === id &&
        (group === undefined || b.group === group) &&
        (occupies(b) || b.status === "Completed"),
    );
    return b ? publicBooking(b) : null;
  });
}
export async function releaseBooking(slug: string, id: string) {
  return transact(key, emptyLedger(), (s) => {
    const b = s.bookings.find(
      (row) => row.id === id && row.slug === slug && row.status === "Seated",
    );
    if (b) {
      b.status = "Completed";
      b.revision++;
    }
  });
}
export function expire(s: Ledger, now: number) {
  s.blocks = s.blocks.filter((x) => x.slot + duration > now);
  s.holds = s.holds.filter((h) => h.expires > now && h.slot > now);
  for (const b of s.bookings) {
    if (b.slot + duration <= now && (upcoming(b) || b.status === "Waitlisted"))
      b.status = "Missed";
  }
}
function spaces(s: Ledger, slug: string, ignore = "", edit = ""): Space[] {
  return [
    ...s.bookings
      .filter((b) => b.slug === slug && occupies(b) && b.id !== edit)
      .map((b) => ({ seat: b.seat, slot: b.slot, kind: "Reserved" as const })),
    ...s.holds
      .filter((h) => h.slug === slug && h.owner !== ignore)
      .map((h) => ({ seat: h.seat, slot: h.slot, kind: "Held" as const })),
    ...s.blocks
      .filter((b) => b.slug === slug)
      .map((b) => ({
        seat: b.seat,
        slot: b.slot,
        kind: "Unavailable" as const,
      })),
  ];
}
export function availability(
  s: Ledger,
  date: string,
  guests: number,
  time: string,
  now: number,
) {
  expire(s, now);
  return Object.fromEntries(
    venues.map((v) => {
      const all = seats(v.slug),
        busy = spaces(s, v.slug);
      return [
        v.slug,
        slots(v.slug, date, now).filter(
          (t) =>
            (!time || time === hour(t)) &&
            all.some((a) => stateAt(a, t, guests, busy) === "Available"),
        ),
      ];
    }),
  );
}
function check(x: unknown, message: string): asserts x {
  if (!x) throw new ReservationError(message);
}
function text(x: unknown, max = 60) {
  check(
    typeof x === "string" && x.length <= max,
    "Check the length of your request.",
  );
  return x.trim();
}
export type Params = {
  slug: string;
  owner: string;
  staff: boolean;
  configured: boolean;
  now: number;
};
export type Action = {
  kind: string;
  id?: string;
  seat?: string;
  slot?: number;
  guests?: number;
  name?: string;
  occasion?: string;
  notes?: string;
  offer?: string;
  group?: string;
  revision?: number;
  rating?: number;
  hold?: string;
};
export function update(
  s: Ledger,
  p: Params,
  op?: Action,
  requestId = "",
): Snapshot {
  const { owner, slug, staff, configured, now } = p;
  if (slug) venue(slug);
  expire(s, now);
  const nonce = owner + ":" + slug + ":" + requestId;
  if (op && requestId && !s.actions.includes(nonce)) {
    const { kind, seat, slot, guests, id } = op;
    const tables = seats(slug);
    const mine = s.bookings.filter((b) => b.owner === owner);
    const manager = staff || !configured;
    const b = s.bookings.find(
      (b) => b.slug === slug && b.id === id && (staff || b.owner === owner),
    );
    const selected = tables.find((t) => t.id === seat);
    const validTime =
      typeof slot === "number" &&
      Number.isSafeInteger(slot) &&
      slot > now &&
      slot - now <= 32 * 86400000 &&
      slots(slug, day(slot), kind === "book" ? now - holdLength : now).includes(
        slot,
      );
    if (kind === "hold" || kind === "wait" || kind === "book") {
      check(
        validTime &&
          typeof guests === "number" &&
          Number.isInteger(guests) &&
          guests >= 1 &&
          guests <= 8,
        "Choose a future slot for 1–8 guests.",
      );
      if (id)
        check(
          b &&
            b.owner === owner &&
            (upcoming(b) || b.status === "Waitlisted") &&
            b.slot > now &&
            op.revision === b.revision,
          "This reservation has changed. Refresh before editing.",
        );
      check(
        !mine.some(
          (x) =>
            x.id !== id &&
            (occupies(x) || x.status === "Waitlisted") &&
            Math.abs(x.slot - slot) < duration,
        ),
        "You already have a booking during this time.",
      );
      const busy = spaces(s, slug, owner, id);
      if (kind !== "wait") {
        check(
          selected && stateAt(selected, slot, guests, busy) === "Available",
          "That table is no longer available. Choose another.",
        );
      } else
        check(
          !tables.some((t) => stateAt(t, slot, guests, busy) === "Available"),
          "A table is available. Select it to book.",
        );
      const current = s.holds.find((h) => h.owner === owner);
      if (kind === "book")
        check(
          current &&
            current.slug === slug &&
            current.seat === seat &&
            current.slot === slot &&
            current.guests === guests &&
            current.edit === (id || "") &&
            current.id === op.hold,
          "Your hold expired. Select a table again.",
        );
      s.holds = s.holds.filter((h) => h.owner !== owner);
      if (kind === "hold") {
        s.holds.push({
          owner,
          slug,
          seat: seat!,
          slot,
          guests,
          expires: now + holdLength,
          edit: id || "",
          id: randomUUID(),
        });
      } else {
        const name = text(op.name),
          occasion = text(op.occasion),
          notes = text(op.notes, 450),
          offer = text(op.offer || ""),
          group = text(op.group || "");
        check(
          name &&
            occasions.includes(occasion) &&
            (!group || /^[0-9a-f-]{36}$/.test(group)),
          "Check your name and occasion.",
        );
        if (offer) {
          const top = dishes
            .filter((d) => d.vendor === venue(slug).name)
            .sort((a, b) => b.reviews - a.reviews)[0];
          const bill = diningBill(slug, [{ id: top.id, qty: guests }], {
            time: slot,
            guests,
            booked: true,
            birthday: occasion === "Birthday",
            method: "UPI",
          });
          check(
            bill.offers.some((o) => o.code === offer && !o.reason),
            "Select an eligible offer.",
          );
        }
        const record: BookingRow = {
          id: id || randomUUID(),
          owner,
          slug,
          slot,
          seat: kind === "wait" ? "" : seat!,
          guests,
          name,
          occasion,
          notes,
          offer,
          group,
          status: kind === "wait" ? "Waitlisted" : "Confirmed",
          revision: (b?.revision ?? 0) + 1,
        };
        check(!b || group === b.group, "Keep the original group when editing.");
        if (group) {
          const plan = s.circles?.[group];
          check(
            plan &&
              plan.members[0]?.owner === owner &&
              plan.chosen === slug &&
              plan.date === day(slot) &&
              plan.members.length === guests &&
              (!plan.booking || plan.booking === id),
            "Your group changed. Reopen the plan and confirm your choice.",
          );
          const preferences = plan.members.map((m) => m.pref);
          check(
            preferences.every(
              (p) =>
                p.from <= hour(slot) &&
                hour(slot) <= p.until &&
                (kind === "wait" ||
                  p.zone === "Any" ||
                  p.zone === selected?.zone),
            ),
            "Choose a time and seat that match the group preferences.",
          );
          const quote = match(
            venue(slug),
            preferences.map((p) => ({
              ...p,
              from: hour(slot),
              until: hour(slot),
            })),
            plan.date,
            now,
          );
          check(
            quote.shares,
            "Check the group's preferences and estimated cost for this time.",
          );
          plan.booking = record.id;
          plan.revision++;
          plan.events = [
            record.status + " · " + venue(slug).name + " · " + hour(slot),
            ...plan.events,
          ].slice(0, 12);
        }
        if (b) Object.assign(b, record);
        else s.bookings.unshift(record);
      }
    } else if (kind === "release") {
      s.holds = s.holds.filter((h) => !(h.owner === owner && h.id === id));
    } else if (kind === "block") {
      check(
        staff && selected && validTime,
        "Merchant access and a future slot are required.",
      );
      const idx = s.blocks.findIndex(
        (x) => x.slug === slug && x.seat === seat && x.slot === slot,
      );
      if (idx !== -1) s.blocks.splice(idx, 1);
      else {
        check(
          stateAt(selected, slot, 1, spaces(s, slug)) === "Available",
          "That time overlaps a reservation, hold or other closure.",
        );
        s.blocks.push({ seat: selected.id, slot, slug });
      }
    } else {
      check(
        b && op.revision === b.revision,
        "Refresh to see the latest reservation.",
      );
      if (kind === "cancel" && (upcoming(b) || b.status === "Waitlisted"))
        b.status = "Cancelled";
      else if (
        kind === "rate" &&
        b.owner === owner &&
        b.status === "Completed" &&
        Number.isInteger(op.rating) &&
        op.rating! >= 1 &&
        op.rating! <= 5
      ) {
        b.rating = op.rating;
        b.feedback = text(op.notes, 240);
      } else if (
        kind === "assign" &&
        manager &&
        (upcoming(b) || b.status === "Waitlisted")
      ) {
        check(
          selected &&
            stateAt(selected, b.slot, b.guests, spaces(s, slug, "", b.id)) ===
              "Available",
          "Select an available table of the correct size.",
        );
        b.seat = selected.id;
        check(
          !b.group ||
            s.circles?.[b.group]?.members.every(
              (m) => m.pref.zone === "Any" || m.pref.zone === selected.zone,
            ),
          "Check this group's seating preferences.",
        );
        b.status = "Accepted";
      } else if (kind === "accept" && manager && b.status === "Confirmed")
        b.status = "Accepted";
      else if (kind === "seat" && manager && upcoming(b)) {
        check(
          !s.bookings.some(
            (x) =>
              x.slug === slug && x.seat === b.seat && x.status === "Seated",
          ),
          "That table is occupied.",
        );
        b.status = "Seated";
      } else if (kind === "complete" && manager && b.status === "Seated")
        b.status = "Completed";
      else throw new ReservationError("This change is unavailable.");
      b.revision++;
    }
    s.actions.push(nonce);
    if (s.actions.length > 3000) s.actions.shift();
  }
  const hold = s.holds.find((h) => h.owner === owner && h.slug === slug);
  return {
    bookings: s.bookings
      .filter((b) => (!slug || b.slug === slug) && (b.owner === owner || staff))
      .map(publicBooking),
    spaces: slug ? spaces(s, slug, owner) : [],
    hold: hold && {
      id: hold.id,
      seat: hold.seat,
      slug,
      slot: hold.slot,
      guests: hold.guests,
      expires: hold.expires,
      edit: hold.edit,
    },
    staff,
    configured,
    now,
  };
}
