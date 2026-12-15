import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { transact } from "@/lib/db";
import { PickupError } from "@/lib/pickup";
import { emptyStore, update } from "@/lib/pickup-store";

export const runtime = "nodejs";

const digest = (value: string) => createHash("sha256").update(value).digest();
const same = (left: string, right: string) => timingSafeEqual(digest(left), digest(right));

async function handle(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const error = (message: string, status: number) =>
    NextResponse.json({ error: message }, { headers, status });
  const existing = request.cookies.get("pickup-device")?.value;
  const device = existing && /^[a-f0-9-]{36}$/.test(existing) ? existing : randomUUID();
  const owner = digest(device).toString("hex");
  const pin = process.env.PICKUP_KITCHEN_PIN;
  const kitchen = request.nextUrl.searchParams.get("view") === "kitchen";
  const credential = pin ? createHmac("sha256", pin).update(owner).digest("hex") : "";
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: request.nextUrl.protocol === "https:",
    path: "/api/pickup",
  };

  try {
    let command;
    let staff = !!(kitchen && pin && same(request.cookies.get("pickup-kitchen")?.value ?? "", credential));
    let setAccess = false;
    if (request.method === "POST") {
      if (device !== existing) return error("Refresh to restore your pickup session.", 401);
      if (
        !request.headers.get("content-type")?.startsWith("application/json") ||
        request.headers.get("sec-fetch-site") === "cross-site" ||
        (request.headers.get("origin") &&
          new URL(request.headers.get("origin")!).host !== request.headers.get("host"))
      ) {
        return error("Use the pickup page to make changes.", 403);
      }
      const raw = await request.text();
      if (raw.length > 16000) return error("Order too large.", 413);
      const body = JSON.parse(raw);
      if (kitchen && pin && typeof body?.pin === "string") {
        if (body.pin && !same(body.pin, pin)) return error("Incorrect kitchen PIN.", 403);
        staff = !!body.pin;
        setAccess = true;
      } else {
        if (!body?.action) return error("Choose an action.", 400);
        command = body;
      }
    }
    const snapshot = await transact("pickup:v1", emptyStore(), (state) =>
      update(state, owner, staff, !!pin, Date.now(), command),
    );
    const response = NextResponse.json(snapshot, { headers });
    if (!existing || device !== existing)
      response.cookies.set("pickup-device", device, { ...cookieOptions, maxAge: 365 * 86400 });
    if (setAccess)
      response.cookies.set("pickup-kitchen", staff ? credential : "", {
        ...cookieOptions,
        maxAge: staff ? 3600 : 0,
      });
    return response;
  } catch (errorValue) {
    if (errorValue instanceof PickupError) return error(errorValue.message, 409);
    if (errorValue instanceof SyntaxError) return error("Check your pickup request.", 400);
    return error("Pickup service unavailable. Please try again.", 503);
  }
}

export { handle as GET, handle as POST };
