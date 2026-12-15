import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { active, balance, day, findDish, midnight, minute, times, type Line } from "../src/lib/pickup";
import { emptyStore, update, type Action } from "../src/lib/pickup-store";

const now = Date.parse("2026-12-16T11:43:00+05:30");
const slot = Date.parse("2026-12-16T13:00:00+05:30");
const dish = (item: string, prep = "Regular veg"): Line => ({
  item,
  count: 1,
  prep,
  note: "",
  option: findDish(item).options[0] || "",
});
const order = (lines = [dish("cold")], benefit = ""): Extract<Action, { kind: "book" }> => ({
  kind: "book",
  canteen: 0,
  slot,
  name: "Asha",
  lines,
  benefit,
  payment: "UPI",
});
function setup() {
  let state = emptyStore();
  return (
    action?: Action,
    args: { owner?: string; staff?: boolean; restricted?: boolean; time?: number; request?: string } = {},
  ) => {
    const next = structuredClone(state);
    const result = update(
      next,
      args.owner ?? "user",
      !!args.staff,
      !!args.restricted,
      args.time ?? now,
      action && { action, request: args.request ?? randomUUID() },
    );
    state = next;
    return result;
  };
}

test("India-time scheduling respects operating hours, kitchen workload, capacity and inventory", () => {
  const act = setup();
  const after = midnight(now) + 19 * 60 * minute;
  assert.equal(times(after, 0, [dish("idli")], [])[0], midnight(now) + day + (8 * 60 + 15) * minute);
  for (const t of [now - minute, now + minute, midnight(now) + 20 * 60 * minute]) {
    assert.throws(() => act({ ...order(), slot: t }), /unavailable/);
  }
  const ten = { ...dish("cold"), count: 10 };
  act(order([ten]));
  assert.throws(() => act(order()), /unavailable/);
  act({ ...order([ten]), slot: slot + 15 * minute });
  assert.throws(() => act({ ...order([ten]), slot: slot + 30 * minute }), /unavailable/);
  for (let i = 0; i < 5; i++) act(order([dish("dosa")]));
  assert.throws(() => act(order([dish("paneer")])), /unavailable/);
});

test("pass holds one credit and bills ₹120 for extras, duplicate submissions and collection are safe", () => {
  const act = setup();
  act({ kind: "activate", tier: "large" });
  const request = randomUUID();
  const book = order([dish("large", "Jain"), dish("cold"), dish("sandwich", "No onion or garlic")], "Pass");
  act(book, { request });
  const { tickets, pass } = act(book, { request });
  assert.equal(tickets.length, 1);
  assert.deepEqual(balance(tickets, pass, now), { held: 1, used: 0, available: 14 });
  const { id, code, total } = tickets[0];
  assert.equal(total, 12000);
  assert.equal(act(undefined, { owner: "another" }).tickets.length, 0);
  assert.throws(() => act({ kind: "accept", id }, { owner: "another" }));
  assert.throws(() => act({ kind: "accept", id }, { restricted: true }));
  assert.equal(act({ kind: "accept", id }, { owner: "another", staff: true }).tickets[0].code, "");
  act({ kind: "delay", id });
  assert.throws(() => act({ kind: "cancel", id }));
  for (let index = 0; index < 3; index++) {
    const result = act({ kind: "ready", items: [{ id, index }] });
    assert.equal(result.tickets[0].status, index === 2 ? "Ready for pickup" : "Delayed");
  }
  assert.throws(() => act({ kind: "collect", id, code: "BAD" }));
  const collected = act({ kind: "collect", id, code });
  assert.deepEqual(balance(collected.tickets, pass, now), { held: 0, used: 1, available: 14 });
  assert.throws(() => act({ kind: "collect", id, code }));
});

test("cancel and expiry release credits, rescheduling cannot reserve a past time", () => {
  const act = setup();
  const { pass } = act({ kind: "activate", tier: "mini" });
  assert.throws(() => act(order([dish("large")], "Pass")));
  for (const cancel of [true, false]) {
    const { id } = act(order([dish("mini")], "Pass")).tickets[0];
    assert.throws(() => act({ kind: "reschedule", id, slot: now - minute }));
    const moved = slot + 15 * minute;
    act({ kind: "reschedule", id, slot: moved });
    const { tickets } = cancel ? act({ kind: "cancel", id }) : act(undefined, { time: moved + 31 * minute });
    assert.equal(tickets.some(active), false);
    assert.equal(balance(tickets, pass, now).available, 15);
  }
});

test("packing batches keep dietary details separate, combos route their individual parts", () => {
  const act = setup();
  assert.throws(() => act(order([dish("cold", "Jain")])));
  assert.throws(() => act({ ...order([dish("large")]), canteen: 1 }));
  const tickets = [dish("pav", "Jain"), dish("pav"), dish("pav", "Jain"), dish("break")].map(
    (line) => act(order([line])).tickets[0],
  );
  assert.deepEqual(
    tickets[3].packs.map((p) => p.item),
    ["sandwich", "cold"],
  );
  tickets.forEach(({ id }) => act({ kind: "accept", id }));
  const ready = (a: number, b: number) =>
    act({ kind: "ready", items: [a, b].map((i) => ({ id: tickets[i].id, index: 0 })) });
  assert.throws(() => ready(0, 1), /different batches/);
  const done = ready(0, 2);
  assert.equal(done.tickets.filter((item) => item.status === "Ready for pickup").length, 2);
});
