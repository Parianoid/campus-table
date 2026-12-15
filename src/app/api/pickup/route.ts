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
  const credential = (expires: number) =>
    expires +
    "." +
    createHmac("sha256", pin ?? "")
      .update(owner + ":" + expires)
      .digest("hex");
  const token = request.cookies.get("pickup-kitchen")?.value ?? "";
  const expiration = Number(token.split(".")[0]);
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: request.nextUrl.protocol === "https:",
    path: "/api/pickup",
  };

  try {
    let command: Parameters<typeof update>[5];
    let staff = !!(kitchen && pin && expiration > Date.now() && same(token, credential(expiration)));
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
        if (body.pin) {
          const correct = same(body.pin, pin);
          const allowed = await transact("kitchen:attempts:" + owner, { count: 0, reset: 0 }, (state) => {
            const now = Date.now();
            if (state.reset < now) {
              state.reset = now + 300_000;
              state.count = 0;
            }
            if (state.count >= 5) return false;
            state.count = correct ? 0 : state.count + 1;
            return true;
          });
          if (!allowed) return error("Too many attempts. Try again in five minutes.", 429);
          if (!correct) return error("Incorrect kitchen PIN.", 403);
        }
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
      response.cookies.set("pickup-kitchen", staff ? credential(Date.now() + 3_600_000) : "", {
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
