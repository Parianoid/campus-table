import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { NextRequest } from "next/server";
import { GET, POST } from "../src/app/api/party/route";
import { line } from "../src/lib/options";
import { partyDish, partyBill, type Party } from "../src/lib/party";

delete process.env.POSTGRES_URL;
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else {
  delete process.env.VERCEL;
  delete process.env.DATABASE_URL;
  process.env.CAMPUS_PARTY_DIR = mkdtempSync(join(tmpdir(), "party-test-"));
}
const vendor = "Parle Pav House";
const jain = {
  action: "add",
  dish: "pav-jain",
  quantity: 1,
  picks: line("pav-jain", 1, partyDish("pav-jain")).picks.map((v) =>
    v === "Standard butter" ? "Less butter" : v,
  ),
};
const regular = {
  action: "add",
  dish: "pav",
  quantity: 1,
  picks: line("pav", 1, partyDish("pav")).picks.map((v) => (v === "Regular" ? "Spicy" : v)),
};

class Browser {
  cookie = "";
  member = "";
  party!: Party;
  id: string;
  constructor(id: string) {
    this.id = id;
  }
  async call(payload?: Record<string, unknown>, status = 200) {
    const me = this.party?.members.find((item) => item.id === this.member);
    const request = new NextRequest("https://demo.example/api/party?id=" + this.id, {
      method: payload ? "POST" : "GET",
      headers: { cookie: this.cookie, origin: "https://demo.example", "content-type": "application/json" },
      body: payload
        ? JSON.stringify({
            operation: randomUUID(),
            revision: me?.revision,
            version: this.party?.revision,
            ...payload,
          })
        : undefined,
    });
    const result = await (payload ? POST : GET)(request);
    const data = await result.json();
    assert.equal(result.status, status, data.error);
    const cookie = result.headers.get("set-cookie");
    if (cookie) {
      assert.match(cookie, /HttpOnly/i);
      assert.match(cookie, /Secure/i);
      this.cookie = cookie.split(";")[0];
    }
    if (data.member) {
      this.member = data.member;
      this.party = data.party;
    }
    assert.ok(!data.token && !data.party?.tokens);
    return data;
  }
}

test("separate participants, stale edits, concurrent checkout, durable named packing and exact shares", async () => {
  const id = randomUUID();
  const [a, b, c, guest] = Array.from({ length: 4 }, () => new Browser(id));
  const create = { action: "create", vendor, duration: 30, name: "Asha", operation: randomUUID() };
  await a.call(create);
  await a.call(create);
  assert.equal(a.party.members.length, 1);
  assert.deepEqual(await guest.call(), { invite: { vendor, closed: false, gate: 0 } });
  await Promise.all([b.call({ action: "join", name: "Dev" }), c.call({ action: "join", name: "Riya" })]);
  await guest.call(regular, 403);
  await b.call({ action: "kick", member: c.member }, 403);
  await b.call({ action: "checkout" }, 403);
  await a.call({ action: "profile", diet: "Jain", budget: 10000 });
  await a.call(regular, 400);
  const item = { ...jain, operation: randomUUID() };
  await Promise.all([a.call(item), b.call(regular), c.call(jain)]);
  await a.call(item);
  assert.equal(a.party.lines.length, 3);
  await c.call({ ...jain, revision: 0 }, 409);
  await b.call({ action: "remove", lineId: a.party.lines.find((line) => line.member === a.member)?.id }, 403);
  await a.call({ action: "ready", ready: true }, 400);
  await a.call({ action: "profile", diet: "Jain", budget: 25000 });
  await Promise.all([a, b, c].map((m) => m.call({ action: "ready", ready: true })));
  await a.call({ action: "checkout", version: 0 }, 409);
  await a.call();
  const bill = partyBill(a.party);
  assert.equal(
    bill.shares.reduce((sum, s) => sum + s.amount, 0),
    bill.total,
  );
  const [one, two] = await Promise.all([a.call({ action: "checkout" }), a.call({ action: "checkout" })]);
  assert.equal(one.party.receipt.id, two.party.receipt.id);
  await b.call(regular, 409);
  await b.call();
  assert.equal(b.party.receipt?.packs.length, 3);
  assert.equal(b.party.receipt?.batches.length, 2);
  assert.ok(b.party.receipt?.batches.some((batch) => batch.quantity === 2));
  assert.equal(b.party.receipt?.total, 12900 * 2 + 11500 + 2000);
  assert.deepEqual(b.party.receipt?.packs.map((pack) => pack.label.split(" · ")[0]).sort(), [
    "Asha",
    "Dev",
    "Riya",
  ]);
  // A fresh process has no access to the parent module cache or connection.
  const fresh = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `const { partyRequest }=require('./src/app/api/party/service.ts');partyRequest(process.env.ROOM,process.env.SESSION).then(({data})=>process.exit(data.party?.receipt?.id===process.env.ORDER?0:1))`,
    ],
    {
      env: { ...process.env, ROOM: id, SESSION: b.cookie.split("=")[1], ORDER: b.party.receipt?.id },
      timeout: 20_000,
    },
  );
  assert.equal(fresh.status, 0, fresh.stderr?.toString());
});

test("combined grocery order, multiple restaurants, leaving and revocation", async () => {
  const id = randomUUID(),
    a = new Browser(id),
    b = new Browser(id),
    c = new Browser(id);
  await a.call({ action: "create", vendor, duration: 30, name: "Asha" });
  await b.call({ action: "join", name: "Dev" });
  await c.call({ action: "join", name: "Riya" });
  await c.call({ action: "leave" });
  await b.call(jain);
  await a.call();
  await a.call({ action: "kick", member: b.member });
  await b.call({ action: "ready", ready: true }, 403);
  assert.equal(a.party.members.length, 1);
  assert.equal(a.party.lines.length, 0);
  await a.call(regular);
  await a.call({
    action: "add",
    dish: "momos-six",
    picks: line("momos-six", 1, partyDish("momos-six")).picks,
    quantity: 1,
  });
  await a.call({ action: "grocery", product: "tea", delta: 1 });
  await a.call({ action: "delivery", mode: 1 });
  await a.call({ action: "ready", ready: true });
  await a.call({ action: "checkout" });
  assert.equal(a.party.receipt?.mode, "Arrive together");
  assert.equal(a.party.receipt?.stops.length, 4);
});

test("a lapsed deadline pauses ordering and only the host can reopen it", async (t) => {
  const id = randomUUID(),
    a = new Browser(id),
    b = new Browser(id);
  await a.call({ action: "create", vendor, duration: 10, name: "Asha", gate: 1 });
  await b.call({ action: "join", name: "Dev" });
  t.mock.method(Date, "now", () => a.party.deadline + 1);
  await b.call(regular, 409);
  await b.call({ action: "extend", duration: 30 }, 403);
  const expired = a.party.deadline;
  t.mock.restoreAll();
  t.mock.method(Date, "now", () => expired + 1);
  await a.call({ action: "extend", duration: 30 });
  await b.call(regular);
  assert.equal(b.party.gate, 1);
  assert.equal(b.party.lines.length, 1);
});
