import { NextRequest, NextResponse } from "next/server";
import { transact } from "@/lib/db";
import { DiningError } from "@/lib/dining";
import { updateDining, emptyRegister } from "@/lib/dining-session";
import {
  staffAccess,
  verifyBooking,
  digest,
  releaseBooking,
} from "@/lib/reserve-store";
import { restaurants } from "@/lib/campus";
export const runtime = "nodejs";
async function handle(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const slug = params.get("slug") ?? "",
    id = params.get("id") ?? "",
    booking = params.get("booking");
  const reply = (data: unknown, status = 200) =>
    NextResponse.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  try {
    if (!restaurants.some((r) => r.slug === slug))
      return reply({ error: "Restaurant not found" }, 404);
    const access = staffAccess(req, slug);
    const device = req.cookies.get("ct-diner")?.value;
    const fresh = !device || !/^[a-f0-9-]{36}$/.test(device);
    const token = fresh ? crypto.randomUUID() : device;
    let cmd: import("@/lib/dining-session").Command | undefined;
    if (req.method === "POST") {
      const origin = req.headers.get("origin");
      if (
        fresh ||
        req.headers.get("sec-fetch-site") === "cross-site" ||
        (origin && new URL(origin).host !== req.headers.get("host")) ||
        !req.headers.get("content-type")?.startsWith("application/json")
      )
        return reply({ error: "Reload to restore the session" }, 403);
      const raw = await req.text();
      if (raw.length > 45000) return reply({ error: "Order too large" }, 413);
      cmd = JSON.parse(raw);
      if (typeof cmd?.operation !== "string")
        return reply({ error: "Missing operation" }, 400);
    }
    const reservation =
      (cmd?.action === "checkout" && cmd.reservation) || booking;
    const b = reservation ? await verifyBooking(req, slug, reservation) : null;
    if (reservation && !b)
      return reply({ error: "Reservation unavailable for this device" }, 403);
    const snapshot = await transact("dining:v1:" + slug, emptyRegister(), (s) =>
      updateDining(
        s,
        { ...access, slug, owner: digest(token), booking: b },
        id,
        cmd,
      ),
    );
    const released = snapshot.rooms.find(
      (s) => s.id === id && s.closed,
    )?.booking;
    if (cmd?.action === "close" && released)
      await releaseBooking(slug, released);
    const response = reply(snapshot);
    if (fresh)
      response.cookies.set("ct-diner", token, {
        httpOnly: true,
        secure: req.nextUrl.protocol === "https:",
        sameSite: "lax",
        maxAge: 31536000,
        path: "/",
      });
    return response;
  } catch (error) {
    if (error instanceof DiningError)
      return reply({ error: error.message }, 409);
    if (error instanceof SyntaxError || error instanceof TypeError)
      return reply({ error: "Review the request" }, 400);
    return reply({ error: "Dining service unavailable. Try again." }, 503);
  }
}
export { handle as GET, handle as POST };
