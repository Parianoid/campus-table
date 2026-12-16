import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { GET, POST } from "../src/app/api/reserve/route";
import { emptyLedger, availability, update } from "../src/lib/reserve-store";
import { slots, day, oneDay, holdLength } from "../src/lib/reserve";
const slug = "momo-junction";
const now = Date.now(),
  date = day(now + oneDay),
  slot = slots(slug, date, now)[0];
const actor = { slug, owner: "a", staff: false, configured: false, now };
const request = {
  guests: 8,
  slot,
  seat: "T8",
  name: "Asha",
  notes: "",
  occasion: "Birthday",
};
test("capacity, overlapping slots, hold expiry, waitlist, cancellation and reassignment", () => {
  const s = emptyLedger();
  const guest = { ...actor, owner: "b" };
  assert.throws(() =>
    update(s, actor, { ...request, kind: "hold", guests: 9 }, randomUUID()),
  );
  assert.throws(() =>
    update(s, actor, { ...request, kind: "hold", slot: now }, randomUUID()),
  );
  assert.throws(() =>
    update(s, actor, { ...request, kind: "hold", seat: "T3" }, randomUUID()),
  );
  const first = update(s, actor, { kind: "hold", ...request }, randomUUID());
  assert.equal(availability(s, date, 8, "", now)[slug].includes(slot), false);
  assert.throws(() =>
    update(
      s,
      guest,
      { kind: "hold", ...request, slot: slot + 1800000 },
      randomUUID(),
    ),
  );
  const expired = now + holdLength;
  assert.throws(() =>
    update(
      s,
      { ...actor, now: expired },
      { kind: "book", ...request, hold: first.hold?.id },
      randomUUID(),
    ),
  );
  const hold = update(s, guest, { kind: "hold", ...request }, randomUUID());
  const book = { kind: "book", ...request, hold: hold.hold!.id },
    op = randomUUID();
  const ticket = update(s, guest, book, op).bookings[0];
  assert.equal(update(s, guest, book, op).bookings.length, 1);
  const wait = update(s, actor, { kind: "wait", ...request }, randomUUID())
    .bookings[0];
  assert.equal(wait.status, "Waitlisted");
  const cancel = { kind: "cancel", id: ticket.id, revision: ticket.revision };
  assert.throws(() => update(s, actor, cancel, randomUUID()));
  update(s, guest, cancel, randomUUID());
  assert.equal(
    update(
      s,
      actor,
      { kind: "assign", id: wait.id, seat: "T8", revision: wait.revision },
      randomUUID(),
    ).bookings[0].status,
    "Accepted",
  );
});
delete process.env.POSTGRES_URL;
if (process.env.TEST_DATABASE_URL)
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else delete process.env.DATABASE_URL;
delete process.env.VERCEL;
process.env.CAMPUS_PARTY_DIR = mkdtempSync(join(tmpdir(), "reserve-"));
test("concurrent clients serialize holds, staff access stays at its merchant", async () => {
  const url = "http://localhost/api/reserve?slug=" + slug;
  const devices = [randomUUID(), randomUUID()];
  const pin = randomUUID();
  process.env.DINEOUT_STAFF_PINS = JSON.stringify({
    [slug]: pin,
    "wok-and-roll": pin,
  });
  const headers = (n: number, cookie = "") => ({
    cookie: "ct-diner=" + devices[n] + ";" + cookie,
    "content-type": "application/json",
  });
  const send = (n: number, action: object, path = url, cookie = "") =>
    POST(
      new NextRequest(path, {
        headers: headers(n, cookie),
        method: "POST",
        body: JSON.stringify({ action, operation: randomUUID() }),
      }),
    );
  const holds = await Promise.all(
    devices.map((_, i) => send(i, { kind: "hold", ...request })),
  );
  assert.deepEqual(holds.map((h) => h.status).sort(), [200, 409]);
  const host = holds.findIndex((h) => h.ok);
  const hold = (await holds[host].json()).hold.id;
  const b = (
    await (await send(host, { kind: "book", ...request, hold })).json()
  ).bookings[0];
  const staff = url + "&staff=1";
  const login = await POST(
    new NextRequest(staff, {
      headers: headers(1 - host),
      method: "POST",
      body: JSON.stringify({ pin }),
    }),
  );
  const cookie = login.headers.get("set-cookie")!.split(";")[0];
  const isolated = await GET(
    new NextRequest(staff.replace(slug, "wok-and-roll"), {
      headers: headers(1 - host, cookie),
    }),
  );
  assert.equal((await isolated.json()).staff, false);
  const action = { kind: "seat", id: b.id, revision: b.revision };
  assert.equal((await send(host, action, staff)).status, 403);
  assert.equal((await send(1 - host, action, staff, cookie)).status, 200);
  assert.equal(
    (
      await send(
        1 - host,
        { ...action, kind: "complete", revision: 2 },
        staff,
        cookie,
      )
    ).status,
    200,
  );
});
