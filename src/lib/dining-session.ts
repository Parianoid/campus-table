import {
  diningBill,
  food,
  methods,
  requireDining as check,
  serving,
  splitBill,
  type Meal,
  type Split,
  type DiningContext,
} from "./dining";
import { seats, type Booking } from "./reserve";
export type Ticket = Meal & {
  guest: string;
  round: number;
  station: string;
  state: "Sent" | "Preparing" | "Served";
};
export type DiningReceipt = {
  id: string;
  time: number;
  items: Meal[];
  method: string;
  subtotal: number;
  discount: number;
  tax: number;
  tip: number;
  total: number;
  code: string;
  shares: { name: string; amount: number; paid: boolean }[];
};
export type Session = {
  id: string;
  seat: string;
  started: number;
  capacity: number;
  booking?: string;
  bookedFor?: number;
  offer?: string;
  names: string[];
  version: number;
  tickets: Ticket[];
  requests: { text: string; guest: string; done: boolean }[];
  receipt?: DiningReceipt;
  closed: boolean;
};
type Room = Session & { owners: string[]; creator: string };
export type Register = {
  rooms: Room[];
  payments: { owner: string; booking?: string; receipt: DiningReceipt }[];
  applied: Record<string, string>;
};
export const emptyRegister = (): Register => ({
  rooms: [],
  payments: [],
  applied: {},
});
export type Access = {
  slug: string;
  owner: string;
  staff: boolean;
  configured: boolean;
  booking?: Booking | null;
};
export type Snapshot = {
  rooms: Session[];
  mine: string[];
  receipts: DiningReceipt[];
  session?: Session;
  me?: string;
  host?: boolean;
  now: number;
  booking?: { slot: number; offer: string; guests: number; seat: string };
  staff: boolean;
};
export type Command = {
  action: string;
  operation: string;
  reservation?: string;
  id?: string;
  name?: string;
  seat?: string;
  lines?: Meal[];
  message?: string;
  index?: number;
  split?: Split;
  ctx?: DiningContext;
  total?: number;
  version?: number;
};
function cleanLines(slug: string, lines: Meal[], previous: Meal[] = []) {
  check(
    Array.isArray(lines) && lines.length + previous.length <= 80,
    "Check order size",
  );
  return lines.map((l) => {
    const d = food(slug, l.id);
    check(
      Array.isArray(l.picks) &&
        typeof l.note === "string" &&
        l.note.length <= 150,
      "Check cooking instructions",
    );
    serving(slug, l);
    const qty = [...lines, ...previous].reduce(
      (s, a) => s + (a.id === d.id ? a.qty : 0),
      0,
    );
    check(
      qty <= d.stock && d.components?.every((c) => c.stock >= qty) !== false,
      "Insufficient stock for " + d.name,
    );
    return {
      id: d.id,
      qty: l.qty,
      picks: l.picks,
      note: l.note,
      owners: l.owners,
    };
  });
}
const text = (s: unknown) => {
  check(
    typeof s === "string" && s.trim() && s.length <= 25,
    "Enter a name up to 25 characters",
  );
  return s.trim();
};
const publicRoom = (r: Room) => {
  const copy: Partial<Room> = { ...r };
  delete copy.owners;
  delete copy.creator;
  return copy as Session;
};
export function updateDining(
  state: Register,
  a: Access,
  id: string,
  cmd?: Command,
  now = Date.now(),
): Snapshot {
  const { slug, booking, owner, staff, configured } = a;
  const manager = (r: Room) => staff || (!configured && r.creator === owner);
  const session = (sid: string) => state.rooms.find((r) => r.id === sid);
  let r = session(id);
  const key = owner + ":" + cmd?.operation;
  if (cmd && state.applied[key] !== undefined) r = session(state.applied[key]);
  else if (cmd) {
    check(/^[\da-f-]{36}$/.test(cmd.operation), "Invalid operation");
    const { action, index = -1 } = cmd;
    if (action === "start") {
      const seat = seats(slug).find(
        (s) => s.id === (booking?.seat || cmd.seat),
      );
      check(seat, "Choose a table");
      check(
        !configured || booking?.status === "Seated" || staff,
        "Scan your table QR or ask the restaurant to check you in",
      );
      check(
        !state.rooms.some(
          (s) => !s.closed && s.seat === seat.id && (configured || manager(s)),
        ),
        "Table already in use",
      );
      check(
        !booking ||
          (!state.rooms.some((s) => s.booking === booking.id) &&
            !state.payments.some((p) => p.booking === booking.id)),
        "Booking already linked",
      );
      r = {
        id: crypto.randomUUID(),
        seat: seat.id,
        booking: booking?.id,
        bookedFor: booking?.slot,
        offer: booking?.offer,
        started: now,
        capacity: seat.capacity,
        creator: owner,
        names: cmd.name === undefined ? [] : [text(cmd.name)],
        owners: cmd.name === undefined ? [] : [owner],
        tickets: [],
        version: 1,
        requests: [],
        closed: false,
      };
      state.rooms.push(r);
    } else if (action === "checkout") {
      check(!r || r.booking === booking?.id, "Verify this table’s reservation");
      check(
        !id ||
          (r &&
            r.owners[0] === owner &&
            !r.closed &&
            !r.receipt &&
            cmd.version === r.version),
        "Only the host can settle an updated bill. Refresh and try again.",
      );
      check(
        !booking ||
          (!state.payments.some((p) => p.booking === booking.id) &&
            !state.rooms.some((s) => s.booking === booking.id && s !== r)),
        "This booking already has a bill",
      );
      const { ctx, split } = cmd;
      check(
        ctx &&
          split &&
          typeof ctx.method === "string" &&
          methods.includes(ctx.method),
        "Select a payment and split",
      );
      check(
        !r || JSON.stringify(split.names) === JSON.stringify(r.names),
        "Check your diners",
      );
      const items = r ? r.tickets : cleanLines(slug, cmd.lines ?? []);
      const bill = diningBill(slug, items, {
        time: r?.bookedFor ?? booking?.slot ?? r?.started ?? now,
        guests: r?.names.length ?? booking?.guests ?? split.names.length,
        booked: !!(booking || r?.booking),
        student: ctx.student === true,
        birthday: ctx.birthday === true,
        method: ctx.method,
        code: ctx.code,
        tip: ctx.tip,
        manual: r ? 0 : ctx.manual,
      });
      check(
        bill.total > 0 &&
          cmd.total === bill.total &&
          (!ctx.code || ctx.code === bill.code),
        "Price or eligibility changed. Review the bill.",
      );
      const amounts = splitBill(bill.amounts, split);
      const receipt = {
        id: crypto.randomUUID(),
        time: now,
        items,
        method: ctx.method,
        subtotal: bill.subtotal,
        discount: bill.discount,
        tax: bill.tax,
        tip: bill.tip,
        total: bill.total,
        code: bill.code,
        shares: amounts.map((amount, i) => ({
          name: split.names[i],
          amount,
          paid: amount === 0 || amounts.length === 1,
        })),
      };
      if (r) {
        r.receipt = receipt;
        r.version++;
      } else state.payments.push({ owner, booking: booking?.id, receipt });
    } else if (action === "pay" && !r) {
      const paid = state.payments.find(
        (p) => p.owner === owner && p.receipt.id === id,
      )?.receipt;
      check(paid?.shares[index], "Unknown share");
      paid.shares[index].paid = true;
    } else {
      check(r && !r.closed, "Table unavailable");
      const me = r.names[r.owners.indexOf(owner)];
      if (action === "join") {
        const name = text(cmd.name);
        check(
          !r.receipt &&
            !me &&
            !r.names.includes(name) &&
            r.names.length < r.capacity,
          "Choose a unique name at an open table with space",
        );
        r.names.push(name);
        r.owners.push(owner);
      } else if (action === "round") {
        check(
          me && !r.receipt && cmd.lines?.length,
          "Join an active table first",
        );
        const lines = cleanLines(slug, cmd.lines, r.tickets);
        const round = (r.tickets.at(-1)?.round ?? 0) + 1;
        for (const l of lines) {
          const owners = l.owners ?? [me];
          check(
            Array.isArray(owners) &&
              owners.length &&
              owners.length <= r.capacity &&
              owners.every((n) => r!.names.includes(n)),
            "Choose the diners sharing this item",
          );
          const station = serving(slug, l).food ? "Kitchen" : "Bar";
          r.tickets.push({
            ...l,
            owners,
            station,
            guest: me,
            round,
            state: "Sent",
          });
        }
      } else if (action === "request") {
        check(
          me &&
            !r.receipt &&
            ["Water", "Service", "Final bill"].includes(cmd.message ?? ""),
          "Invalid request",
        );
        check(
          !r.requests.some(
            (t) => t.guest === me && t.text === cmd.message && !t.done,
          ),
          "Already requested",
        );
        r.requests.push({ text: cmd.message!, guest: me, done: false });
      } else if (action === "pay") {
        const share = r.receipt?.shares[index];
        check(share && share.name === me, "Only pay your own share");
        share.paid = true;
      } else {
        check(manager(r), "Staff access required");
        if (action === "serve") {
          const ticket = r.tickets[index];
          check(ticket && cmd.version === r.version, "Ticket changed, refresh");
          ticket.state = ticket.state === "Sent" ? "Preparing" : "Served";
        } else if (action === "done") {
          check(r.requests[index], "Request not found");
          r.requests[index].done = true;
        } else {
          check(
            action === "close" &&
              (!r.tickets.length || r.receipt?.shares.every((s) => s.paid)),
            "Settle the bill before releasing the table",
          );
          r.closed = true;
        }
      }
      r.version++;
    }
    state.applied[key] = r?.id ?? "";
  }
  const member = r?.owners.indexOf(owner) ?? -1;
  const mine = state.rooms.filter((s) => s.owners.includes(owner));
  return {
    now,
    staff: staff || !configured,
    rooms: state.rooms
      .filter((s) => manager(s) || s.owners.includes(owner))
      .map(publicRoom),
    mine: mine.map((s) => s.id),
    session: r && member >= 0 ? publicRoom(r) : undefined,
    me: r?.names[member],
    host: member === 0,
    receipts: state.payments
      .filter((p) => p.owner === owner)
      .map((p) => p.receipt)
      .reverse(),
    booking: booking
      ? {
          slot: booking.slot,
          offer: booking.offer,
          guests: booking.guests,
          seat: booking.seat,
        }
      : undefined,
  };
}
