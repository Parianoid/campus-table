import { useState } from "react";
import { PickupSummary } from "./pickup-summary";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  TicketCheck,
  CheckCircle2,
} from "lucide-react";
import { money, updateCampus } from "@/lib/campus";
import { status, type Order } from "@/lib/basket";
import { gates } from "@/lib/routing";
import { ist } from "@/lib/coupons";
import { ReceiptDetails } from "../party/experience";
import { useShop } from "./store";
import { Empty } from "./ui";
export function Events({ kitchen = false }: { kitchen?: boolean }) {
  const { legacy, history, sync, busy, clock, notify } = useShop();
  const [event, set] = useState({
    name: "Campus Fest",
    date: ist(clock + 86400000)
      .toISOString()
      .slice(0, 10),
    total: 160,
    jain: 70,
  });
  const [id, save] = useState(() => crypto.randomUUID());
  const events = [...history.events, ...legacy.events];
  const diff = event.total - event.jain;
  return (
    <div className="shop">
      {!kitchen && (
        <>
          <h1>Event catering</h1>
          <div className="checkout">
            <form
              className="panel stack"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await sync({ action: "event", id, event })) {
                  save(crypto.randomUUID());
                  notify("Catering request sent");
                }
              }}
            >
              <h2>Pav bhaji for a crowd</h2>
              <label>
                Event name
                <input
                  required
                  maxLength={70}
                  value={event.name}
                  onChange={(e) => set({ ...event, name: e.target.value })}
                />
              </label>
              <label>
                Service date
                <input
                  type="date"
                  required
                  min={ist(clock).toISOString().slice(0, 10)}
                  value={event.date}
                  onChange={(e) => set({ ...event, date: e.target.value })}
                />
              </label>
              <div className="fieldGrid">
                <label>
                  Total plates
                  <input
                    type="number"
                    required
                    min={1}
                    max={1000}
                    value={event.total}
                    onChange={(e) => set({ ...event, total: +e.target.value })}
                  />
                </label>
                <label>
                  Jain plates
                  <input
                    type="number"
                    required
                    min={0}
                    max={event.total}
                    value={event.jain}
                    onChange={(e) => set({ ...event, jain: +e.target.value })}
                  />
                </label>
              </div>
              <strong>
                {diff < 0
                  ? "Jain plates exceed total"
                  : event.jain + " Jain + " + diff + " regular vegetarian"}
              </strong>
              <button disabled={busy || diff < 0} className="cta">
                Request catering
              </button>
            </form>
            <div className="stack">
              <h2>Planning a smaller meal?</h2>
              <p>
                Invite friends to choose their own dishes or select “Pack for
                Roommate” when adding a meal. Set individual budgets in the
                cart.
              </p>
              <div className="wrap">
                <Link href="/party" className="chip">
                  Start a party
                </Link>
                <Link href="/food" className="chip">
                  Shop for two
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
      <h2>{kitchen ? "Event packing sheet" : "Catering requests"}</h2>
      {!events.length && <p>No requests yet.</p>}
      {events.map((e) => (
        <section key={e.id} className="panel stack">
          <h3>
            {e.name} · {e.total} plates
          </h3>
          <p>
            {e.date} · {e.status}
          </p>
          <strong>
            {e.jain} Jain + {e.total - e.jain} regular vegetarian
          </strong>
          {kitchen && e.status === "Requested" && (
            <button
              className="chip"
              disabled={busy}
              onClick={() =>
                history.events.includes(e)
                  ? sync({ action: "confirm", id: e.id })
                  : updateCampus((s) => ({
                      ...s,
                      events: s.events.map((x) =>
                        x.id === e.id ? { ...x, status: "Confirmed" } : x,
                      ),
                    }))
              }
            >
              Confirm catering
            </button>
          )}
        </section>
      ))}
    </div>
  );
}
function Track({ order: o, kitchen }: { order: Order; kitchen: boolean }) {
  const { clock, sync, busy } = useShop();
  const refund = o.groups.reduce(
    (n, g) => n + (g.status === "Confirmed" ? 0 : g.total),
    0,
  );
  return (
    <article className="panel stack">
      <h3>
        #{o.id.slice(0, 6)} · {o.route.mode}
      </h3>
      <p>
        {new Date(o.time).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}{" "}
        IST · {gates[o.gate].name} · {o.payment}
      </p>
      {o.revised && <p>{o.revised}</p>}
      {o.groups.map((g) => {
        const state = status(o, g, clock);
        const end = o.route.timeline.find((t) => t.name === g.name)!.arrive;
        const remaining = Math.ceil(end - (clock - o.time) / 60000);
        const mutate = (action: string) =>
          sync({ action, id: o.id, vendor: g.name });
        const active = g.status === "Confirmed" && state !== "Delivered";
        return (
          <div className="stack" key={g.name}>
            <div className="spread">
              <strong>{g.name}</strong>
              <strong>{money(g.total)}</strong>
            </div>
            <p className="good">
              {state}
              {active
                ? " · " +
                  Math.max(1, remaining) +
                  "–" +
                  (Math.max(1, remaining) + 5) +
                  " min"
                : ""}
            </p>
            {active && (
              <progress
                aria-label={"Progress for " + g.name}
                max={end}
                value={Math.max(1, end - remaining)}
              />
            )}
            {g.lines.map((l, i) => (
              <div key={i}>
                <b>
                  {l.owner} · {l.qty} × {l.name}
                </b>
                <p>{[...l.picks, l.note].filter(Boolean).join(" · ")}</p>
              </div>
            ))}
            <p>
              {money(g.subtotal)} + {money(g.packaging + g.delivery + g.tax)}{" "}
              fees − {money(g.selected.savings)}{" "}
              {g.selected.code || "item savings"}
            </p>
            {active && state !== "On the way" && (
              <div className="wrap">
                {kitchen ? (
                  <>
                    <button
                      disabled={busy || g.delay > 0}
                      className="chip"
                      onClick={() => mutate("delay")}
                    >
                      Delay 15 min
                    </button>
                    <button
                      disabled={busy}
                      className="chip"
                      onClick={() => mutate("reject")}
                    >
                      Reject merchant
                    </button>
                  </>
                ) : (
                  <button
                    disabled={busy}
                    className="action"
                    onClick={() => mutate("cancel")}
                  >
                    Cancel {g.name} · refund {money(g.total)}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {refund > 0 && (
        <p>
          Simulated refund · {money(refund)} of {money(o.total)} to {o.payment}
        </p>
      )}
      {o.allocation && !refund && (
        <p>
          {o.allocation.map((a) => a.name + " " + money(a.amount)).join(" · ")}
        </p>
      )}
      {!o.allocation && o.shares.Roommate > 0 && !refund && (
        <p>
          You {money(o.shares.You)} · Roommate {money(o.shares.Roommate)}
        </p>
      )}
      <h3 className="spread">
        Net paid <span>{money(o.total - refund)}</span>
      </h3>
    </article>
  );
}
export function Orders({ kitchen = false }: { kitchen?: boolean }) {
  const { history, legacy, offline, sync } = useShop();
  return (
    <div className="shop">
      {kitchen ? (
        <h2>Delivery simulator · this browser</h2>
      ) : (
        <>
          <div className="spread">
            <h1>Orders</h1>
            <CheckCircle2 className="good" />
          </div>
          <div className="wrap">
            <Link href="/pickup" className="chip">
              <TicketCheck size={17} />
              Pickup tickets <ChevronRight size={15} />
            </Link>
            <Link href="/events" className="chip">
              <CalendarDays size={17} />
              Catering ({history.events.length + legacy.events.length})
            </Link>
          </div>
        </>
      )}
      {!kitchen && <PickupSummary />}
      {offline && (
        <button className="chip" onClick={() => sync()}>
          History unavailable · Retry
        </button>
      )}
      {!kitchen &&
        !offline &&
        !history.orders.length &&
        !legacy.food.length &&
        !legacy.pickup.length && (
          <Empty title="No delivery orders yet">
            <Link href="/food" className="chip">
              Find your first meal
            </Link>
          </Empty>
        )}
      <div className="cards">
        {history.orders.map((o) => (
          <Track key={o.id} order={o} kitchen={kitchen} />
        ))}
      </div>
      {legacy.food.map((o) => (
        <div className="panel stack" key={o.id}>
          <h3>
            {o.detail} · {money(o.total)}
          </h3>
          {o.receipt && <ReceiptDetails receipt={o.receipt} />}
        </div>
      ))}
      {legacy.pickup.map((o) => (
        <div className="panel" key={o.id}>
          {o.name} · {o.meal} · {o.variant} · {o.slot} · {o.status} · #{o.id}
        </div>
      ))}
    </div>
  );
}
