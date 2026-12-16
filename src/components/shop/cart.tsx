import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  BadgePercent,
  Check,
  CreditCard,
  Smartphone,
  Banknote,
  Trash2,
  Bike,
  Clock,
  Route,
  ChevronRight,
} from "lucide-react";
import { money, dishes, restaurants } from "@/lib/campus";
import { payments, resolve } from "@/lib/basket";
import { gates, marketStop } from "@/lib/routing";
import { expiry } from "@/lib/coupons";
import { useShop } from "./store";
import { Empty, Price, Sheet, Step } from "./ui";
import "./checkout.css";
import { SplitEditor } from "../dining/split";
import { newSplit } from "@/lib/dining";
function Preview() {
  const {
    bill: { route },
    cart,
  } = useShop();
  const stops = route.sequence.map(
    (name) => restaurants.find((r) => r.name === name) ?? marketStop,
  );
  const points = [...stops, gates[cart.gate]];
  const lats = points.map((p) => p.lat),
    lngs = points.map((p) => p.lng);
  function offset(val: number, range: number[]) {
    const min = Math.min(...range);
    return (val - min) / (Math.max(...range) - min || 1);
  }
  const coords = points.map((p) => [
    24 + offset(p.lng, lngs) * 294,
    116 - offset(p.lat, lats) * 95,
  ]);
  return (
    <svg
      className="routeMap"
      viewBox="0 0 342 140"
      role="img"
      aria-label={
        "Estimated route for " +
        route.sequence.join(", ") +
        " to " +
        gates[cart.gate].name
      }
    >
      {coords.slice(0, -1).map(([x, y], i) => {
        const [a, b] = coords[cart.mode === 2 ? i + 1 : coords.length - 1];
        return (
          <path
            key={i}
            d={`M${x} ${y} L${a} ${b}`}
            stroke="#be3b00"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
        );
      })}
      {coords.map(([x, y], i) => (
        <g key={i}>
          <circle
            cx={x}
            cy={y}
            r="11"
            fill={i === stops.length ? "#10753b" : "#191919"}
          />
          <text
            textAnchor="middle"
            fontSize={11}
            fontWeight={800}
            fill="white"
            x={x}
            y={y + 4}
          >
            {i === stops.length ? "✓" : i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}
function Merchants() {
  const { cart, change, bill, edit, notify } = useShop();
  const [view, set] = useState("");
  const [code, enter] = useState("");
  const group = bill.groups.find((g) => g.name === view);
  function apply(c: string) {
    const selected = group?.offers.find((o) => o.code === c);
    if (!selected || selected.reason) return;
    change({ ...cart, codes: { ...cart.codes, [view]: c } });
    set("");
    enter("");
    notify(c ? "Applied " + c : "Using item offers");
  }
  const typed = group?.offers.find((o) => o.code === code);
  return (
    <>
      {bill.groups.map((g) => {
        const r = restaurants.find((x) => x.name === g.name);
        const remove = () =>
          change({
            ...cart,
            mode: 0,
            lines: cart.lines.filter((l) => resolve(l).merchant !== g.name),
          });
        return (
          <section key={g.name} className="panel stack">
            <div className="spread">
              <Link href={r ? "/restaurant/" + r.slug : "/market"}>
                <h3>
                  {g.name} <ChevronRight size={17} />
                </h3>
                <small>{g.unavailable || g.prep + " min prep"}</small>
              </Link>
              <button
                className="circle"
                aria-label={"Remove " + g.name}
                onClick={remove}
              >
                <Trash2 size={18} />
              </button>
            </div>
            {cart.lines.map((l, index) => {
              const row = resolve(l);
              if (row.merchant !== g.name) return null;
              const dish = dishes.find((d) => d.id === l.id);
              return (
                <div key={index} className="cartline">
                  <Image width={70} height={70} src={row.image} alt="" />
                  <div>
                    <strong>{row.name}</strong>
                    <p>
                      {l.owner} · {l.picks.join(" · ")} {l.note}
                    </p>
                    {dish && (
                      <button
                        className="action"
                        onClick={() => edit({ dish, index })}
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  <div>
                    <Step
                      qty={l.qty}
                      max={Math.min(row.stock, 30)}
                      set={(qty) =>
                        change({
                          ...cart,
                          mode: 0,
                          lines: cart.lines
                            .map((x, i) => (i === index ? { ...x, qty } : x))
                            .filter((x) => x.qty > 0),
                        })
                      }
                    />
                    <b>{money(row.regular * l.qty)}</b>
                  </div>
                </div>
              );
            })}
            <button className="coupon spread" onClick={() => set(g.name)}>
              <BadgePercent size={20} />
              <span>
                {g.selected.code || "Item offers"} · Save{" "}
                {money(g.selected.savings)}
                <small>
                  {g.offers[0].savings > g.selected.savings
                    ? "Better price available"
                    : "Compare prices & coupons"}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
            <div className="charges">
              <div className="spread">
                Regular subtotal<span>{money(g.subtotal)}</span>
              </div>
              <div className="spread">
                Packaging<span>{money(g.packaging)}</span>
              </div>
              <div className="spread">
                Additional tax<span>{money(g.tax)}</span>
              </div>
              <div className="spread">
                Delivery share<span>{money(g.delivery)}</span>
              </div>
              <div className="spread good">
                {g.selected.code || "Item offers"}
                <span>−{money(g.selected.savings)}</span>
              </div>
              <strong className="spread">
                Merchant total <Price n={g.total} />
              </strong>
            </div>
          </section>
        );
      })}
      {group && (
        <Sheet
          title="Compare payable totals"
          close={() => {
            enter("");
            set("");
          }}
        >
          <p>
            One code per restaurant on regular prices. Item discounts do not
            stack. Valid through {expiry} IST within offer hours.
          </p>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              apply(code);
            }}
          >
            <input
              aria-label="Coupon code"
              placeholder="Enter coupon code"
              value={code}
              onChange={(e) => enter(e.target.value.trim().toUpperCase())}
            />
            <button
              className="cta"
              disabled={!code || !typed || !!typed.reason}
            >
              Apply
            </button>
          </form>
          {code && (
            <p role="status">
              {typed ? typed.reason || typed.title : "Unknown code"}
            </p>
          )}
          {group.offers.map((o, i) => (
            <button
              className="choice"
              key={o.code}
              aria-pressed={o.code === group.selected.code}
              disabled={!!o.reason}
              onClick={() => apply(o.code)}
            >
              <b>
                {o.code || "Item offers"}
                {i === 0 ? " · Best price" : ""}
              </b>
              {!o.reason && (
                <strong className="good">
                  {" "}
                  ·{" "}
                  {money(
                    group.subtotal +
                      group.delivery +
                      group.packaging -
                      o.savings,
                  )}{" "}
                  payable
                </strong>
              )}
              <small>
                {o.title} · {o.reason || "Save " + money(o.savings)}
              </small>
            </button>
          ))}
          {group.selected.code && (
            <button className="action" onClick={() => apply("")}>
              Remove coupon
            </button>
          )}
        </Sheet>
      )}
    </>
  );
}
export function Cart() {
  const { cart, change, bill, checkout, busy, offline, sync } = useShop();
  const [payment, select] = useState(payments[0]);
  const [confirmed, finish] = useState(false);
  const [shared, toggle] = useState(false);
  const { route } = bill;
  const count = bill.groups.length;
  if (!count && confirmed)
    return (
      <div className="empty">
        <Check className="good pop" size={42} />
        <h2>Order confirmed</h2>
        <Link className="chip" href="/orders">
          Track order
        </Link>
      </div>
    );
  if (!count)
    return (
      <Empty title="Your cart is empty">
        <p>Combine food and groceries from nearby shops.</p>
        <Link href="/food" className="cta">
          Find food
        </Link>
      </Empty>
    );
  return (
    <div className="shop">
      <div className="spread">
        <h1>Your cart</h1>
        <Link href="/food" className="action">
          + Add restaurant
        </Link>
      </div>
      <div className="checkout">
        <div className="stack">
          <Merchants />
          <div className="wrap">
            <Link className="chip" href="/market">
              + Instamart
            </Link>
            <Link className="chip" href="/party">
              Order with friends
            </Link>
            <button className="chip" onClick={() => toggle(!shared)}>
              Pack budgets
            </button>
            <button
              className="chip"
              aria-pressed={!!cart.split}
              onClick={() =>
                change({
                  ...cart,
                  split: cart.split
                    ? undefined
                    : {
                        ...newSplit(["You", "Roommate"]),
                        mode: "Item-wise",
                        caps: [
                          cart.budgets.You ?? null,
                          cart.budgets.Roommate ?? null,
                        ],
                        owners: bill.splitItems.map((i) => [i.owner]),
                      },
                })
              }
            >
              {cart.split ? "Remove group split" : "Split with friends"}
            </button>
          </div>
          {cart.split && (
            <section className="panel">
              <SplitEditor
                split={cart.split}
                set={(split) => change({ ...cart, split })}
                amounts={bill.splitItems.map((i) => i.amount)}
                labels={bill.splitItems.map((i) => i.name)}
              />
            </section>
          )}
          {!cart.split &&
            (shared ||
              bill.shares.Roommate > 0 ||
              Object.keys(cart.budgets).length > 0) && (
              <section className="panel stack">
                <h3>Split by meal value</h3>
                <p>
                  Choose “Pack for” when editing a meal. Leave the cap blank for
                  no limit.
                </p>
                {Object.entries(bill.shares).map(([name, n]) => (
                  <label key={name}>
                    {name} · {money(n)}
                    <input
                      type="range"
                      min={0}
                      max={2000}
                      step={10}
                      aria-label={name + " budget slider"}
                      value={(cart.budgets[name] ?? 200000) / 100}
                      onChange={(e) =>
                        change({
                          ...cart,
                          budgets: {
                            ...cart.budgets,
                            [name]: Number(e.target.value) * 100,
                          },
                        })
                      }
                    />
                    <input
                      aria-label={name + " budget"}
                      placeholder="Budget in ₹"
                      type="number"
                      min={0}
                      value={
                        cart.budgets[name] == null
                          ? ""
                          : cart.budgets[name] / 100
                      }
                      onChange={(e) => {
                        const budgets = { ...cart.budgets };
                        if (e.target.value)
                          budgets[name] = Math.round(
                            Number(e.target.value) * 100,
                          );
                        else delete budgets[name];
                        change({ ...cart, budgets });
                      }}
                    />
                  </label>
                ))}
              </section>
            )}
        </div>
        <div className="stack">
          <section className="panel stack">
            <h2>To {gates[cart.gate].name}</h2>
            {bill.choices.map((option, mode) => {
              const Icon = [Bike, Clock, Route][mode];
              return (
                <button
                  className="choice"
                  key={mode}
                  aria-pressed={route.mode === option.mode}
                  disabled={!!option.reason}
                  onClick={() => change({ ...cart, mode })}
                >
                  <strong className="spread">
                    <span>
                      <Icon size={17} /> {option.mode}
                    </span>
                    {money(option.fee)}
                  </strong>
                  <small>
                    {option.reason ||
                      option.minutes +
                        "–" +
                        (option.minutes + 5) +
                        " min · " +
                        [
                          "Independent dispatch",
                          "Time each pickup for a common arrival",
                          "Collect in sequence",
                        ][mode]}
                  </small>
                </button>
              );
            })}
            <p>
              Delivery estimates include packaging. Timings and rider pay are
              simulated.
            </p>
            {count > 1 && <Preview />}
            <div className="timeline">
              {route.timeline.map((t, i) => (
                <div className="spread" key={t.name}>
                  <strong>
                    {i + 1}. {t.name}
                  </strong>
                  <small>
                    Pickup +{t.at}m · Arrival +{t.arrive}m
                  </small>
                </div>
              ))}
              <b>{gates[cart.gate].name}</b>
            </div>
            <details>
              <summary>How the route works</summary>
              <p>
                Extra wait {route.wait} min · Detour {route.extraKm} km.
                Estimated rider payout {route.payout.map(money).join(" + ")}
                {cart.mode === 2 ? " including stop premium" : ""}. Payout is
                separate from your charges.
              </p>
            </details>
          </section>
          <section className="panel stack">
            <h2>Payment</h2>
            <div className="wrap">
              {payments.map((p, i) => {
                const Icon = [Smartphone, CreditCard, Banknote][i];
                return (
                  <button
                    className="chip"
                    aria-pressed={payment === p}
                    key={p}
                    onClick={() => select(p)}
                  >
                    <Icon size={18} />
                    {p}
                  </button>
                );
              })}
            </div>
            <b className="good">
              Saving{" "}
              {money(bill.groups.reduce((n, g) => n + g.selected.savings, 0))}{" "}
              on this order
            </b>
            <h3 className="spread">
              Total payable <Price n={bill.total} />
            </h3>
            {bill.error && <p role="alert">{bill.error}</p>}
            {offline ? (
              <button className="cta" onClick={() => sync()}>
                Reconnect to checkout
              </button>
            ) : (
              <button
                className="cta"
                disabled={!!bill.error || busy}
                onClick={async () => finish(await checkout(payment))}
              >
                <Check size={17} />
                {busy ? "Checking…" : "Confirm demo payment"} ·{" "}
                {money(bill.total)}
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
