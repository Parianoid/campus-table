import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { digest, key, emptyLedger, expire } from "@/lib/reserve-store";
import { occupies, type Space } from "@/lib/reserve";
import { transact } from "@/lib/db";
import {
  GroupError,
  consensus,
  emptyCircle,
  type Circle,
  type Command,
} from "@/lib/consensus";
export const runtime = "nodejs";
type Ledger = ReturnType<typeof emptyLedger> & {
  circles?: Record<string, Circle>;
};
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
async function handle(req: NextRequest) {
  const reply = (body: unknown, status = 200) =>
    NextResponse.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!uuid.test(id)) return reply({ error: "Invalid invitation." }, 400);
  const old = req.cookies.get("ct-diner")?.value || "";
  const device = uuid.test(old) ? old : randomUUID();
  const owner = digest(device);
  try {
    let command: Command = { action: "read" };
    if (req.method === "POST") {
      const origin = req.headers.get("origin");
      if (
        req.headers.get("sec-fetch-site") === "cross-site" ||
        (origin && new URL(origin).host !== req.headers.get("host")) ||
        !req.headers.get("content-type")?.startsWith("application/json")
      )
        return reply({ error: "Open the invite on Campus Table." }, 403);
      const body = await req.text();
      if (body.length > 5000) return reply({ error: "Plan too large." }, 413);
      command = JSON.parse(body);
      if (!command || typeof command.action !== "string")
        throw new GroupError("Invalid request.");
    }
    const result = await transact(key, emptyLedger() as Ledger, (s) => {
      const now = Date.now();
      expire(s, now);
      const circles = (s.circles ??= {});
      const circle = (circles[id] ??= emptyCircle());
      const booking = s.bookings.find(
        (b) =>
          b.group === id &&
          b.id === (circle.booking || command.booking) &&
          b.owner === circle.members[0]?.owner &&
          occupiesOrCompleted(b.status),
      );
      const busy: Record<string, Space[]> = {};
      function add(
        r: { slug: string; slot: number; seat: string },
        kind: Space["kind"],
      ) {
        (busy[r.slug] ??= []).push({ slot: r.slot, seat: r.seat, kind });
      }
      for (const b of s.bookings)
        if (occupies(b) && b !== booking) add(b, "Reserved");
      for (const h of s.holds)
        if (h.owner !== circle.members[0]?.owner) add(h, "Held");
      for (const b of s.blocks) add(b, "Unavailable");
      return consensus(circle, owner, command, now, busy, booking);
    });
    const r = reply(result);
    if (old !== device)
      r.cookies.set("ct-diner", device, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 90 * 86400,
      });
    return r;
  } catch (e) {
    if (e instanceof GroupError || e instanceof SyntaxError)
      return reply(
        { error: e instanceof GroupError ? e.message : "Invalid JSON." },
        400,
      );
    return reply(
      { error: "Plans temporarily unavailable. Please retry." },
      503,
    );
  }
}
function occupiesOrCompleted(status: string) {
  return ["Accepted", "Confirmed", "Seated", "Completed"].includes(status);
}
export { handle as GET, handle as POST };
