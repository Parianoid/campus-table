import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { NextRequest } from "next/server";
import { GET, POST } from "../src/app/api/dining/route";
import { diningBill, food, newSplit } from "../src/lib/dining";
import { line } from "../src/lib/options";
delete process.env.VERCEL;
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.DINEOUT_STAFF_PINS;
process.env.CAMPUS_PARTY_DIR = mkdtempSync(join(tmpdir(), "ctdine-"));
const slug = "momo-junction";
async function send(cookie: string, id = "", data?: object, status = 200) {
  const url = "http://localhost/api/dining?slug=" + slug + "&id=" + id;
  const res = await (data ? POST : GET)(
    new NextRequest(url, {
      method: data ? "POST" : "GET",
      headers: { cookie, "content-type": "application/json" },
      body: data
        ? JSON.stringify({ operation: randomUUID(), ...data })
        : undefined,
    }),
  );
  const payload = await res.json();
  assert.equal(res.status, status, payload.error);
  return payload;
}
test("table membership, parallel rounds, staff isolation, idempotent settlement", async () => {
  const host = "ct-diner=" + randomUUID(),
    guest = "ct-diner=" + randomUUID();
  const start = await send(host, "", {
    action: "start",
    name: "Asha",
    seat: "T1",
  });
  const id = start.session.id;
  assert.equal((await send(guest, id)).session, undefined);
  await send(guest, id, { action: "join", name: "Dev" });
  await send(guest, id, { action: "serve", index: 0 }, 409);
  const lines = [line("momos-six", 1, food(slug, "momos-six"))];
  await Promise.all(
    [host, guest].map((c) => send(c, id, { action: "round", lines })),
  );
  const { session: r } = await send(host, id);
  assert.equal(r.tickets.length, 2);
  assert.equal(r.tickets[1].round, 2);
  const ctx = { method: "UPI", time: Date.now(), guests: 2 };
  const total = diningBill(slug, r.tickets, ctx).total;
  const pay = {
    operation: randomUUID(),
    action: "checkout",
    version: r.version,
    ctx,
    total,
    split: newSplit(r.names),
  };
  await send(guest, id, pay, 409);
  const paid = await Promise.all([send(host, id, pay), send(host, id, pay)]);
  assert.equal(paid[0].session.receipt.id, paid[1].session.receipt.id);
  await send(host, id, { action: "pay", index: 1 }, 409);
  await send(host, id, { action: "pay", index: 0 });
  await send(guest, id, { action: "pay", index: 1 });
  await send(host, id, { action: "close" });
  assert.equal((await send(guest, id)).session.closed, true);
});
