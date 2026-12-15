import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { GET, POST } from "../src/app/api/pickup/route";
import { times } from "../src/lib/pickup";

delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.VERCEL;
process.env.CAMPUS_PARTY_DIR = mkdtempSync(join(tmpdir(), "canteen-test-"));
const pin = randomUUID();
process.env.PICKUP_KITCHEN_PIN = pin;
const url = "http://localhost/api/pickup?view=kitchen";

async function browser() {
  const first = await GET(new NextRequest(url));
  const device = first.cookies.get("pickup-device");
  assert.ok(device?.httpOnly);
  let cookie = "pickup-device=" + device.value;
  return async (body?: object, status: number | number[] = 200) => {
    const response = body
      ? await POST(
          new NextRequest(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", cookie },
            body: JSON.stringify(body),
          }),
        )
      : await GET(new NextRequest(url, { headers: { cookie } }));
    const token = response.cookies.get("pickup-kitchen");
    if (token) cookie = "pickup-device=" + device.value + "; pickup-kitchen=" + token.value;
    if (Array.isArray(status)) {
      assert.ok(status.includes(response.status));
      return response.status;
    }
    assert.equal(response.status, status);
    return response.json();
  };
}

test("staff access separates tickets, preserves pickup secrets and rejects simultaneous handoffs", async () => {
  const student = await browser();
  const staff = await browser();
  const lines = [{ item: "break", count: 1, prep: "Regular veg", option: "", note: "Separate packs" }];
  const slot = times(Date.now(), 0, lines, [])[2];
  const book = {
    request: randomUUID(),
    action: { kind: "book", canteen: 0, slot, name: "Student", payment: "Card", benefit: "", lines },
  };
  await Promise.all([student(book), student(book)]);
  const { tickets } = await student();
  assert.equal(tickets.length, 1);
  const { id, code } = tickets[0];
  assert.equal((await staff()).tickets.length, 0);
  const accept = { request: randomUUID(), action: { kind: "accept", id } };
  await student(accept, 409);
  await staff({ pin: "incorrect" }, 403);
  const response = await staff({ pin });
  assert.equal(response.tickets[0].code, "");
  assert.equal(response.tickets[0].owner, undefined);
  await staff(accept);
  for (const index of [0, 1])
    await staff({ request: randomUUID(), action: { kind: "ready", items: [{ id, index }] } });
  assert.equal((await student()).tickets[0].status, "Ready for pickup");
  await staff({ request: randomUUID(), action: { kind: "collect", id, code: "wrong" } }, 409);
  const results = await Promise.all(
    [0, 1].map(() => staff({ request: randomUUID(), action: { kind: "collect", id, code } }, [200, 409])),
  );
  assert.deepEqual(results.sort(), [200, 409]);
  assert.equal((await student()).tickets[0].status, "Collected");
  await staff({ pin: "" });
  assert.equal((await staff()).tickets.length, 0);
  for (let i = 0; i < 5; i++) await staff({ pin: "incorrect" }, 403);
  await staff({ pin }, 429);
});
