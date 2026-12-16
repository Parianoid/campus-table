import { useState } from "react";
import { CheckCircle, ReceiptText } from "lucide-react";
import {
  diningBill,
  food,
  methods,
  newSplit,
  serving,
  splitBill,
  type Meal,
  type DiningContext,
} from "@/lib/dining";
import { money } from "@/lib/campus";
import type { DiningReceipt, Session } from "@/lib/dining-session";
import { SplitEditor } from "./split";
import { Price } from "../shop/ui";
import type { useRegister } from "./use-register";
import css from "./dining.module.css";

type API = ReturnType<typeof useRegister>;
export function Receipt({
  receipt: r,
  api,
  slug,
  room,
}: {
  receipt: DiningReceipt;
  api: API;
  slug: string;
  room?: Session;
}) {
  const paid = r.shares.every((s) => s.paid);
  return (
    <section className={"panel stack " + css.receipt}>
      <h2>
        <CheckCircle size={24} />{" "}
        {paid ? "Paid in full" : "Settlement in progress"}
      </h2>
      <small>
        Simulated receipt #{r.id.slice(0, 8)} · {r.method} ·{" "}
        {new Date(r.time).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}{" "}
        IST
      </small>
      {r.items.map((l, i) => (
        <div key={i} className="spread">
          <span>
            {l.qty} × {food(slug, l.id).name}
          </span>
          <b>{money(serving(slug, l).price)}</b>
        </div>
      ))}
      <p>
        Subtotal {money(r.subtotal)} · {r.code || "Discount"} −
        {money(r.discount)} · Tax {money(r.tax)} · Tip {money(r.tip)}
      </p>
      <h3 className="spread">Total {money(r.total)}</h3>
      {r.shares.map((s, index) => (
        <div key={s.name} className="spread">
          <strong>
            {s.name} · {money(s.amount)}
          </strong>
          {s.paid ? (
            <b className="good">Paid</b>
          ) : !room || s.name === api.data?.me ? (
            <button
              disabled={api.busy}
              className="cta"
              onClick={() =>
                api.send({ action: "pay", index }, room?.id ?? r.id)
              }
            >
              Pay {s.name}’s share
            </button>
          ) : (
            <span>Pending</span>
          )}
        </div>
      ))}
    </section>
  );
}

export function Bill({
  slug,
  api,
  lines,
  room,
  clear,
}: {
  slug: string;
  api: API;
  lines: Meal[];
  room?: Session;
  clear: () => void;
}) {
  const booking = api.data?.booking;
  const [manual, enter] = useState(0);
  const [fields, change] = useState<Partial<DiningContext>>({
    method: "UPI",
    code: room?.offer || booking?.offer || undefined,
  });
  const [split, set] = useState(
    () =>
      ({
        ...newSplit(room?.names ?? ["You"]),
        mode: "Item-wise" as const,
        owners: lines.map((l) => l.owners ?? room?.names ?? ["You"]),
      }) as ReturnType<typeof newSplit>,
  );
  const [editing, edit] = useState(false);
  const ctx: DiningContext = {
    ...fields,
    manual,
    time:
      room?.bookedFor ?? booking?.slot ?? room?.started ?? api.data?.now ?? 0,
    guests: booking?.guests ?? room?.names.length ?? split.names.length,
  };
  const bill = diningBill(slug, lines, {
    ...ctx,
    booked: !!(booking || room?.booking),
  });
  const invalid = !!fields.code && fields.code !== bill.code;
  let valid = true;
  try {
    splitBill(bill.amounts, split);
  } catch {
    valid = false;
  }
  async function pay() {
    const next = await api.send({
      action: "checkout",
      reservation: room?.booking,
      version: room?.version,
      lines: room ? undefined : lines,
      split,
      ctx,
      total: bill.total,
    });
    if (next) clear();
  }
  return (
    <section className={"stack " + css.bill}>
      <h2>
        <ReceiptText size={24} /> Review bill
      </h2>
      {!lines.length && !room && (
        <label>
          Restaurant subtotal before tax (₹)
          <input
            type="number"
            inputMode="decimal"
            step=".01"
            min="0"
            max="1000000"
            value={manual ? manual / 100 : ""}
            placeholder="Enter amount"
            onChange={(e) =>
              enter(
                Math.min(
                  100000000,
                  Math.max(0, Math.round(+e.target.value * 100)),
                ),
              )
            }
          />
        </label>
      )}
      <fieldset>
        <legend>Payment method</legend>
        <div className="wrap">
          {methods.map((method) => (
            <button
              key={method}
              className="chip"
              aria-pressed={fields.method === method}
              onClick={() => change({ ...fields, method })}
            >
              {method}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="wrap">
        <button
          className="chip"
          aria-pressed={!!fields.student}
          onClick={() => change({ ...fields, student: !fields.student })}
        >
          I have student ID
        </button>
        <button
          className="chip"
          aria-pressed={!!fields.birthday}
          onClick={() => change({ ...fields, birthday: !fields.birthday })}
        >
          Birthday celebration
        </button>
      </div>
      <details>
        <summary>Compare discounts · {bill.code || "None"}</summary>
        <p>Choose one. No stacking. Offers use the dining time in Mumbai.</p>
        <div className="wrap">
          <button
            className="chip"
            aria-pressed={fields.code === undefined}
            onClick={() => change({ ...fields, code: undefined })}
          >
            Best eligible
          </button>
          <button
            className="chip"
            aria-pressed={fields.code === ""}
            onClick={() => change({ ...fields, code: "" })}
          >
            No offer
          </button>
        </div>
        {bill.offers.map((o) => (
          <button
            className="choice"
            key={o.code}
            disabled={!!o.reason}
            aria-pressed={o.code === bill.code}
            onClick={() => change({ ...fields, code: o.code })}
          >
            <b>
              {o.code} · {o.reason || "Save " + money(o.savings)}
            </b>
            <small>{o.title}</small>
          </button>
        ))}
      </details>
      {invalid && (
        <p role="alert">
          {fields.code} unavailable. Choose another offer or reset to best
          eligible.
        </p>
      )}
      <label>
        Optional tip (₹)
        <input
          type="number"
          step=".01"
          min="0"
          max="10000"
          value={fields.tip ? fields.tip / 100 : ""}
          placeholder="0"
          onChange={(e) =>
            change({
              ...fields,
              tip: Math.min(
                1000000,
                Math.max(0, Math.round(+e.target.value * 100)),
              ),
            })
          }
        />
      </label>
      <div className="spread">
        Subtotal <b>{money(bill.subtotal)}</b>
      </div>
      <div className="spread good">
        {bill.code || "Discount"} <b>−{money(bill.discount)}</b>
      </div>
      <div className="spread">
        Illustrative tax (5%) <b>{money(bill.tax)}</b>
      </div>
      <h3 className="spread">
        Total with tip <Price n={bill.total} />
      </h3>
      <button
        className="chip"
        aria-pressed={editing}
        onClick={() => edit(!editing)}
      >
        Split bill · {split.names.length}{" "}
        {split.names.length === 1 ? "diner" : "diners"}
      </button>
      {(editing || !valid) && (
        <SplitEditor
          split={split}
          set={set}
          fixed={!!room}
          amounts={bill.amounts}
          labels={
            lines.length
              ? lines.map((l) => l.qty + " × " + food(slug, l.id).name)
              : ["Restaurant bill"]
          }
        />
      )}
      <button
        className="cta"
        disabled={
          (!!api.problem && api.problem.startsWith("Reconnecting")) ||
          api.busy ||
          !valid ||
          !bill.total ||
          invalid
        }
        onClick={pay}
      >
        {split.names.length > 1 ? "Lock shares" : "Simulate payment"} ·{" "}
        {money(bill.total)}
      </button>
      {api.problem && <p role="alert">{api.problem}</p>}
    </section>
  );
}
