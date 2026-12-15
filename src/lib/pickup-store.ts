import { randomBytes, randomUUID } from "node:crypto";
import {
  active,
  balance,
  canteens,
  day,
  findDish,
  loadOf,
  midnight,
  minute,
  PickupError,
  quote,
  serves,
  splitLines,
  tiers,
  times,
  type Line,
  type Pass,
  type Snapshot,
  type Ticket,
} from "./pickup";

type StoredTicket = Ticket & { owner: string };
export type Store = {
  orders: StoredTicket[];
  passes: Record<string, Pass>;
  requests: Record<string, number>;
};
export const emptyStore = (): Store => ({ orders: [], passes: {}, requests: {} });

export type Action =
  | { kind: "activate"; tier: string }
  | {
      kind: "book";
      name: string;
      canteen: number;
      slot: number;
      lines: Line[];
      benefit: string;
      payment: string;
    }
  | { kind: "cancel"; id: string }
  | { kind: "accept" | "delay"; id: string }
  | { kind: "reschedule"; id: string; slot: number }
  | { kind: "ready"; items: { id: string; index: number }[] }
  | { kind: "collect"; id: string; code: string };

function check(ok: unknown, error: string): asserts ok {
  if (!ok) throw new PickupError(error);
}

function validate(line: Line, place: number): Line {
  check(line && typeof line === "object", "Check the order items.");
  const { item, count, prep, option, note } = line;
  const dish = findDish(item);
  check(serves(place, dish), "This item is unavailable here.");
  check(Number.isInteger(count) && count >= 1 && count <= 10, "Choose 1–10 portions per item.");
  check(
    dish.choices.includes(prep) && (dish.options.length ? dish.options.includes(option) : option === ""),
    "Select a supported preparation.",
  );
  check(typeof note === "string" && note.length <= 100, "Use up to 100 characters for instructions.");
  return { item, count, prep, option, note: note.trim() };
}

export function update(
  store: Store,
  owner: string,
  staff: boolean,
  restricted: boolean,
  now: number,
  command?: { request: string; action: Action },
): Snapshot {
  for (const ticket of store.orders) {
    if (active(ticket) && ticket.slot + 30 * minute <= now) ticket.status = "Expired";
  }
  const mine = () => store.orders.filter((order) => order.owner === owner);
  const loads = (except?: string) =>
    store.orders
      .filter((order) => order.id !== except && order.status !== "Cancelled" && order.slot >= midnight(now))
      .map(loadOf);
  const pass = store.passes[owner];
  const credits = balance(mine(), pass, now);
  function available(slot: number, canteen: number, lines: Line[], except?: string) {
    check(
      times(now, canteen, lines, loads(except)).includes(slot),
      "Pickup time unavailable. Choose another slot.",
    );
  }
  function find(id: string, kitchen = false) {
    const ticket = store.orders.find((t) => t.id === id);
    check(
      ticket && (kitchen ? staff || (!restricted && ticket.owner === owner) : ticket.owner === owner),
      "Ticket unavailable.",
    );
    return ticket;
  }

  if (command) {
    const { action, request } = command;
    check(
      typeof request === "string" && /^[a-f0-9-]{36}$/.test(request) && action && typeof action === "object",
      "Invalid pickup request.",
    );
    const key = owner + ":" + request;
    if (!store.requests[key]) {
      switch (action.kind) {
        case "activate": {
          check(!credits.held && !credits.available, "Finish the current pass first.");
          check(
            tiers.some((t) => t.id === action.tier),
            "Choose a pass tier.",
          );
          store.passes[owner] = { id: randomUUID(), tier: action.tier, start: now, expires: now + 30 * day };
          break;
        }
        case "book": {
          const { name, canteen, slot, benefit, payment } = action;
          check(typeof name === "string" && name.trim() && name.length <= 32, "Enter a short pickup name.");
          check(Number.isInteger(canteen) && canteens[canteen], "Choose a canteen.");
          check(
            Array.isArray(action.lines) && action.lines.length && action.lines.length <= 20,
            "Select 1–20 items.",
          );
          const lines = action.lines.map((line) => validate(line, canteen));
          available(slot, canteen, lines);
          check(["UPI", "Card"].includes(payment), "Choose a demo payment.");
          const { saved, total } = quote(lines, benefit, pass?.tier);
          if (benefit === "Pass")
            check(
              credits.available > 0 && slot < pass.expires && saved > 0,
              "This slot or thali cannot use a credit.",
            );
          else check(benefit === "" || (benefit === "CAMPUS10" && saved > 0), "Discount unavailable.");
          let code: string;
          do {
            code = randomBytes(4).toString("hex").toUpperCase();
          } while (store.orders.some((t) => t.code === code));
          store.orders.unshift({
            owner,
            id: randomUUID(),
            code,
            name: name.trim(),
            canteen,
            slot,
            lines,
            packs: splitLines(lines),
            status: "Confirmed",
            passId: benefit === "Pass" ? pass.id : undefined,
            payment,
            saved,
            total,
          });
          break;
        }
        case "cancel":
        case "reschedule": {
          const ticket = find(action.id);
          check(
            ticket.status === "Confirmed" && ticket.slot > now,
            "Changes close when the kitchen accepts the order or the slot begins.",
          );
          if (action.kind === "cancel") ticket.status = "Cancelled";
          else {
            available(action.slot, ticket.canteen, ticket.lines, ticket.id);
            if (ticket.passId) check(action.slot < pass.expires, "Select a time within pass validity.");
            ticket.slot = action.slot;
          }
          break;
        }
        case "accept":
        case "delay": {
          const ticket = find(action.id, true);
          check(
            action.kind === "accept" ? ticket.status === "Confirmed" : ticket.status === "Preparing",
            "Order status has changed.",
          );
          ticket.status = action.kind === "accept" ? "Preparing" : "Delayed";
          break;
        }
        case "ready": {
          check(
            Array.isArray(action.items) && action.items.length && action.items.length <= 60,
            "Choose an item to prepare.",
          );
          let signature = "";
          for (const entry of action.items) {
            check(entry && Number.isInteger(entry.index), "Invalid preparation.");
            const ticket = find(entry.id, true);
            check(["Preparing", "Delayed"].includes(ticket.status), "Accept each order before packing.");
            const pack = ticket.packs[entry.index];
            check(pack && !pack.ready, "Check the packing queue.");
            const details = JSON.stringify([
              ticket.slot,
              ticket.canteen,
              pack.item,
              pack.prep,
              pack.option,
              pack.note,
            ]);
            check(!signature || signature === details, "Prepare different batches separately.");
            signature = details;
            pack.ready = true;
            if (ticket.packs.every((p) => p.ready)) ticket.status = "Ready for pickup";
          }
          break;
        }
        case "collect": {
          const ticket = find(action.id, true);
          check(ticket.status === "Ready for pickup", "This order is not awaiting collection.");
          check(
            typeof action.code === "string" && ticket.code === action.code.trim().toUpperCase(),
            "Incorrect pickup code.",
          );
          ticket.status = "Collected";
          break;
        }
        default:
          throw new PickupError("Unknown pickup request.");
      }
      store.requests[key] = now;
      for (const [id, time] of Object.entries(store.requests))
        if (now - time > 3 * day) delete store.requests[id];
    }
  }

  const tickets = (staff ? store.orders : mine()).map((ticket) => {
    const { owner: holder, ...visible } = ticket;
    if (staff || holder !== owner) visible.code = "";
    return visible;
  });
  return { now, tickets, pass: store.passes[owner], loads: loads(), staff, canUnlock: restricted };
}
