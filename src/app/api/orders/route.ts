import { cookies } from "next/headers";
import { transact } from "@/lib/db";
import {
  payments,
  quote,
  replan,
  status,
  type History,
  type Order,
} from "@/lib/basket";
import { ist } from "@/lib/coupons";
const valid = (key: unknown): key is string =>
  typeof key === "string" && /^[a-f0-9-]{36}$/.test(key);
const empty: History = { orders: [], events: [] };
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
class Invalid extends Error {}
async function session() {
  const jar = await cookies();
  let key = jar.get("ct_orders")?.value;
  if (!valid(key)) {
    key = crypto.randomUUID();
    jar.set("ct_orders", key, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 31536000,
      path: "/",
    });
  }
  return "delivery:" + key;
}
export async function GET() {
  try {
    return json(await transact(await session(), empty, (state) => state));
  } catch {
    return json({ error: "Order history unavailable. Please retry." }, 503);
  }
}
export async function POST(request: Request) {
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return json({ error: "Invalid origin" }, 403);
  const raw = await request.text();
  if (raw.length > 45000) return json({ error: "Basket too large" }, 413);
  try {
    const { id, action, cart, total, payment, event, vendor } = JSON.parse(raw);
    if (!valid(id)) throw new Invalid("Invalid request");
    const state = await transact(await session(), empty, (state) => {
      const now = Date.now();
      if (action === "book") {
        if (state.orders.some((o) => o.id === id)) return state;
        if (!payments.includes(payment) || !cart?.lines?.length)
          throw new Invalid("Check payment and basket");
        const bill = (() => {
          try {
            return quote(cart, !state.orders.length, now);
          } catch {
            throw new Invalid("Review items and quantities");
          }
        })();
        if (
          bill.error ||
          bill.total !== total ||
          bill.choices[cart.mode] !== bill.route
        )
          throw new Invalid(
            bill.error || "Price or delivery changed. Review your cart.",
          );
        const groups: Order["groups"] = bill.groups.map((g) => {
          const {
            name,
            lines,
            subtotal,
            prep,
            packaging,
            tax,
            delivery,
            selected,
            unavailable,
            total,
          } = g;
          return {
            name,
            lines,
            subtotal,
            prep,
            packaging,
            tax,
            delivery,
            selected,
            unavailable,
            total,
            status: "Confirmed",
            delay: 0,
          };
        });
        state.orders.unshift({
          id,
          time: now,
          payment,
          gate: cart.gate,
          total,
          route: bill.route,
          shares: bill.shares,
          allocation: bill.allocation,
          groups,
        });
      } else if (action === "event") {
        if (state.events.some((e) => e.id === id)) return state;
        const { name, total, jain, date } = event;
        if (
          typeof name !== "string" ||
          !name.trim() ||
          name.length > 70 ||
          !Number.isInteger(total) ||
          !Number.isInteger(jain) ||
          total < 1 ||
          total > 1000 ||
          jain < 0 ||
          jain > total ||
          !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          new Date(date).toISOString().slice(0, 10) !== date ||
          date < ist(now).toISOString().slice(0, 10)
        )
          throw new Invalid("Check event details");
        state.events.unshift({
          id,
          name,
          total,
          jain,
          date,
          status: "Requested",
        });
      } else if (action === "confirm") {
        const item = state.events.find((e) => e.id === id);
        if (!item) throw new Invalid("Unknown event");
        item.status = "Confirmed";
      } else {
        const order = state.orders.find((o) => o.id === id),
          group = order?.groups.find((g) => g.name === vendor);
        if (!group || !order || !["cancel", "reject", "delay"].includes(action))
          throw new Invalid("Unknown order");
        if (group.status !== "Confirmed") return state;
        if (["On the way", "Delivered"].includes(status(order, group, now)))
          throw new Invalid("Already dispatched");
        if (action === "delay") {
          if (group.delay) return state;
          group.delay = 15;
        } else group.status = action === "cancel" ? "Cancelled" : "Rejected";
        replan(order, now);
      }
      return state;
    });
    return json(state);
  } catch (e) {
    if (
      e instanceof Invalid ||
      e instanceof SyntaxError ||
      e instanceof TypeError ||
      e instanceof RangeError
    )
      return json(
        { error: e instanceof Invalid ? e.message : "Invalid request" },
        400,
      );
    return json(
      { error: "Network or storage issue. Retry with this basket." },
      503,
    );
  }
}
