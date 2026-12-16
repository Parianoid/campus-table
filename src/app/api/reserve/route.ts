import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { transact } from "@/lib/db";
import { ReservationError, venue } from "@/lib/reserve";
import {
  availability,
  digest,
  staffAccess,
  safeEqual,
  staffToken,
  pinFor,
  key,
  emptyLedger,
  update,
} from "@/lib/reserve-store";

export const runtime = "nodejs";
async function handler(req: NextRequest) {
  const reply = (data: unknown, status = 200) =>
    NextResponse.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const fail = (error: string, status = 400) => reply({ error }, status);
  try {
    const q = req.nextUrl.searchParams,
      slug = q.get("slug") || "";
    if (slug) venue(slug);
    if (req.method === "GET" && q.has("reviews")) {
      const branch = venue(q.get("reviews") || "");
      return reply({
        reviews: await transact(key, emptyLedger(), (s) =>
          s.bookings
            .filter((b) => b.slug === branch.slug && b.rating)
            .map((b) => ({ rating: b.rating, feedback: b.feedback || "" })),
        ),
      });
    }
    if (req.method === "GET" && q.has("date")) {
      const guests = Number(q.get("guests") || 2);
      if (!Number.isInteger(guests) || guests < 1 || guests > 8)
        return fail("Choose 1–8 guests.");
      return reply({
        availability: await transact(key, emptyLedger(), (s) =>
          availability(
            s,
            q.get("date")!,
            guests,
            q.get("time") || "",
            Date.now(),
          ),
        ),
      });
    }
    const existing = req.cookies.get("ct-diner")?.value;
    const device =
      existing && /^[a-f0-9-]{36}$/.test(existing) ? existing : randomUUID();
    const owner = digest(device);
    const manager = q.get("staff") === "1" && !!slug;
    const access = staffAccess(req, slug);
    let staff = manager && access.staff && device === existing;
    let action: import("@/lib/reserve-store").Action | undefined,
      operation = "",
      token: string | undefined;
    if (req.method === "POST") {
      const origin = req.headers.get("origin");
      if (
        !slug ||
        device !== existing ||
        req.headers.get("sec-fetch-site") === "cross-site" ||
        (origin && new URL(origin).host !== req.headers.get("host")) ||
        !req.headers.get("content-type")?.startsWith("application/json")
      )
        return fail("Refresh this page to restore your session.", 403);
      const raw = await req.text();
      if (raw.length > 3000) return fail("Shorten your request.");
      const body = JSON.parse(raw);
      if (manager && typeof body?.pin === "string" && access.configured) {
        if (body.pin) {
          const ok = safeEqual(body.pin, pinFor(slug));
          const allowed = await transact(
            "dineout:attempt:" + slug + ":" + owner,
            { start: 0, count: 0 },
            (a) => {
              if (Date.now() - a.start >= 300000) {
                a.start = Date.now();
                a.count = 0;
              }
              if (a.count >= 5) return false;
              a.count = ok ? 0 : a.count + 1;
              return true;
            },
          );
          if (!allowed || !ok)
            return fail(
              "Check your merchant PIN. Five attempts per five minutes.",
              403,
            );
        }
        staff = !!body.pin;
        token = staff ? staffToken(slug, owner, Date.now() + 3600000) : "";
      } else {
        if (
          !body?.action ||
          typeof body.operation !== "string" ||
          !/^[0-9a-f-]{36}$/.test(body.operation)
        )
          return fail("Invalid request.");
        if (typeof body.action.kind !== "string")
          return fail("Unknown action.");
        action = body.action as import("@/lib/reserve-store").Action;
        operation = body.operation;
        if (manager && access.configured && !staff)
          return fail("Unlock the merchant workspace.", 403);
        if (
          !manager &&
          !["hold", "release", "book", "wait", "cancel", "rate"].includes(
            action.kind,
          )
        )
          return fail("Use the merchant workspace.", 403);
      }
    }
    const result = await transact(key, emptyLedger(), (s) =>
      update(
        s,
        { owner, slug, staff, configured: access.configured, now: Date.now() },
        action,
        operation,
      ),
    );
    const res = reply(result);
    const options = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: req.nextUrl.protocol === "https:",
      path: "/api",
    };
    if (device !== existing)
      res.cookies.set("ct-diner", device, { ...options, maxAge: 31536000 });
    if (token !== undefined)
      res.cookies.set("ct-merchant", token, {
        ...options,
        maxAge: token ? 3600 : 0,
      });
    return res;
  } catch (e) {
    if (e instanceof ReservationError) return fail(e.message, 409);
    if (e instanceof SyntaxError) return fail("Invalid details.");
    return fail("Unable to load reservations. Please retry.", 503);
  }
}
export { handler as GET, handler as POST };
