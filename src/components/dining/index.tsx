"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Trash2,
  BellRing,
  GlassWater,
  ReceiptText,
} from "lucide-react";
import { money, photo } from "@/lib/campus";
import { venue, seats } from "@/lib/reserve";
import { linkTo, menuFor } from "@/lib/venues";
import { quote, blank } from "@/lib/basket";
import { diningBill, serving, type Meal } from "@/lib/dining";
import { useRegister } from "./use-register";
import { Invite } from "./kitchen";
import { Bill, Receipt } from "./bill";
import { Menu } from "./menu";
import css from "./dining.module.css";

type Props = { slug: string; screen: "menu" | "pay" | "table" };
export function Dining(props: Props) {
  const query = useSearchParams();
  const id = query.get("id") || "",
    booking = query.get("booking") || "";
  return (
    <Experience
      key={[props.slug, props.screen, id, booking].join(":")}
      {...props}
      id={id}
      booking={booking}
    />
  );
}
function Experience({
  slug,
  screen,
  id,
  booking,
}: Props & { id: string; booking: string }) {
  const v = venue(slug),
    menu = menuFor(v);
  const table = screen === "table",
    pay = screen === "pay";
  const router = useRouter();
  const api = useRegister(slug, id, booking, table);
  const { data, send, busy, problem } = api;
  const room = data?.session;
  const [name, identify] = useState(""),
    [seat, choose] = useState("T1"),
    [last, settle] = useState("");
  const storage = "ct-dine:" + slug + (table ? ":" + id : "");
  const [draft, set] = useState<Meal[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved: Meal[] = JSON.parse(localStorage.getItem(storage) || "[]");
        if (
          Array.isArray(saved) &&
          saved.length <= 60 &&
          saved.every(
            (l) => serving(slug, l).price > 0 && Array.isArray(l.picks),
          )
        )
          set(saved);
      } catch {
        localStorage.removeItem(storage);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [storage, slug]);
  function save(next: Meal[]) {
    localStorage.setItem(storage, JSON.stringify(next));
    set(next);
  }
  const submitted = room?.tickets ?? [];
  const all = [...submitted, ...draft];
  const order = all.map((l) => ({
    id: l.id,
    qty: l.qty,
    picks: l.picks!,
    note: l.note ?? "",
    owner: "You",
  }));
  const estimate = diningBill(slug, all, {
    time:
      room?.bookedFor ?? data?.booking?.slot ?? room?.started ?? data?.now ?? 0,
    guests: data?.booking?.guests ?? room?.names.length ?? 1,
    booked: !!(room?.booking || data?.booking),
  });
  const delivery =
    order.length && order.length <= 60
      ? quote({ ...blank, lines: order }, false, data?.now ?? 0)
      : null;
  const url = (path: string) =>
    linkTo(v, path) +
    (booking ? "?booking=" + encodeURIComponent(booking) : "");
  const inactive = room?.closed || !!room?.receipt;
  const receipt = room?.receipt;
  const waiting = table && !room;
  const review =
    table && room && submitted.length > 0 && !draft.length && data?.host;
  const target = (sid: string) => linkTo(v, "table") + "?id=" + sid;
  const showMenu = !pay && !waiting && !inactive;
  return (
    <div className={"shop " + css.scope}>
      <div className="spread">
        <Link className="action" href={linkTo(v)}>
          <ArrowLeft size={17} /> Restaurant
        </Link>
        <Link
          className="chip"
          href={
            pay ? url("menu") : table ? "/dineout/staff/" + slug : url("table")
          }
        >
          {pay ? "Browse menu" : table ? "Staff view" : "Order at table"}
        </Link>
      </div>
      <div className={css.hero}>
        <div className="stack">
          <h1>{v.name}</h1>
          <b>
            {table
              ? room
                ? "Table " + room.seat + " · " + room.names.join(", ")
                : "Table ordering"
              : pay
                ? "Pay bill"
                : "Dining menu"}{" "}
            · {v.area}
          </b>
          <p>Illustrative menu and service. No real payments.</p>
          {room && !inactive && (
            <div className="wrap">
              <Invite slug={slug} id={room.id} />
              <small>
                {room.names.length} of {room.capacity} seats
              </small>
            </div>
          )}
        </div>
        <Image alt={v.cuisine} src={photo(v.image)} width={300} height={200} />
      </div>
      {problem && <p role="alert">{problem}</p>}
      {!data ? (
        <div role="status" className="skeleton">
          Connecting…
        </div>
      ) : waiting ? (
        <section className="panel stack">
          <h2>
            {id
              ? "Join this table"
              : booking
                ? "Use your reservation"
                : "Start a demo table"}
          </h2>
          {!id && !booking && (
            <fieldset>
              <legend>Choose a table or open a private QR invitation</legend>
              <div className="wrap">
                {seats(slug).map((s) => (
                  <button
                    className="chip"
                    key={s.id}
                    aria-pressed={s.id === seat}
                    onClick={() => choose(s.id)}
                  >
                    {s.id} · {s.zone} · {s.capacity}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {data.booking && (
            <b>
              {data.booking.seat} · {data.booking.guests} guests
            </b>
          )}
          <label>
            Your name
            <input
              maxLength={25}
              value={name}
              onChange={(e) => identify(e.target.value)}
            />
          </label>
          <button
            className="cta"
            disabled={!name.trim() || busy}
            onClick={async () => {
              const next = await send({
                action: id ? "join" : "start",
                name,
                seat,
              });
              if (!id && next?.session) router.replace(target(next.session.id));
            }}
          >
            {id ? "Join table" : "Start table"}
          </button>
          {data.rooms
            .filter((r) => data.mine.includes(r.id))
            .map((r) => (
              <Link key={r.id} className="choice" href={target(r.id)}>
                Reopen {r.seat} · {r.names.join(", ")} ·{" "}
                {r.closed ? "Closed" : r.receipt ? "Receipt" : "Active"}
              </Link>
            ))}
        </section>
      ) : (
        <>
          {room && !inactive && (
            <div className="wrap">
              {["Water", "Service", "Final bill"].map((message, i) => {
                const Icon = [GlassWater, BellRing, ReceiptText][i];
                return (
                  <button
                    className="chip"
                    key={message}
                    disabled={
                      busy ||
                      room.requests.some(
                        (m) =>
                          m.text === message && !m.done && m.guest === data.me,
                      )
                    }
                    onClick={() => send({ action: "request", message })}
                  >
                    <Icon size={18} />
                    {message}
                  </button>
                );
              })}
              {room.requests.map(
                (m, i) =>
                  m.guest === data.me && (
                    <small key={i}>
                      {m.text} · {m.done ? "Done" : "Requested"}
                    </small>
                  ),
              )}
            </div>
          )}
          {receipt && (
            <Receipt receipt={receipt} api={api} slug={slug} room={room} />
          )}
          {room?.closed && <p>Table released</p>}
          {!inactive && !last && (
            <div className={showMenu ? css.layout : "stack"}>
              {showMenu && (
                <Menu
                  menu={menu}
                  names={room?.names ?? ["You"]}
                  me={data.me ?? "You"}
                  add={(l) => save([...draft, l])}
                />
              )}
              <div
                className={"stack " + (showMenu ? css.basket : "")}
                id="estimate"
              >
                <h2>
                  {room
                    ? "Running bill"
                    : pay
                      ? "Your items"
                      : "Plan your meal"}
                </h2>
                {!all.length && (
                  <p>
                    {pay
                      ? "Enter a subtotal from the restaurant, or return to the menu for an itemized estimate."
                      : "Choose a dish to calculate the bill."}
                  </p>
                )}
                {all.map((l, i) => {
                  const t = submitted[i],
                    item = serving(slug, l);
                  return (
                    <div className={css.line} key={i}>
                      <div>
                        <b>
                          {l.qty} × {item.name}
                        </b>
                        <p>
                          {l.picks?.join(" · ")} {l.note}
                        </p>
                        {t && (
                          <small>
                            {t.guest} · Round {t.round} · {t.station} ·{" "}
                            {t.state} · {t.owners?.join(", ")}
                          </small>
                        )}
                      </div>
                      <b>{money(item.price)}</b>
                      {!t && (
                        <button
                          aria-label={"Remove " + item.name}
                          onClick={() =>
                            save(
                              draft.filter(
                                (_, k) => k !== i - submitted.length,
                              ),
                            )
                          }
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  );
                })}
                {!pay && !!all.length && (
                  <>
                    <p>
                      Subtotal {money(estimate.subtotal)} ·{" "}
                      {estimate.code || "Savings"} −{money(estimate.discount)} ·
                      Tax {money(estimate.tax)}
                    </p>
                    <h3 className="spread">
                      Dining estimate <b>{money(estimate.total)}</b>
                    </h3>
                    {!table && (
                      <>
                        <p>
                          Delivery{" "}
                          {delivery && !delivery.error
                            ? money(delivery.total)
                            : "unavailable"}{" "}
                          {v.pickup
                            ? " · Takeaway " +
                              money(Math.round(estimate.subtotal * 1.05))
                            : ""}
                        </p>
                        <small>
                          Takeaway includes estimated tax. Delivery includes
                          fees. Dining offers apply at the venue only.
                        </small>
                        <Link className="cta" href={url("pay")}>
                          Review & split bill
                        </Link>
                        <Link className="chip" href={url("reserve")}>
                          Reserve a table
                        </Link>
                      </>
                    )}
                  </>
                )}
                {room && draft.length > 0 && (
                  <button
                    className="cta"
                    disabled={busy}
                    onClick={async () => {
                      if (await send({ action: "round", lines: draft }))
                        save([]);
                    }}
                  >
                    Send round {(submitted.at(-1)?.round ?? 0) + 1}
                  </button>
                )}
                {room && !data.host && (
                  <small>
                    The host can finalize the split. You can pay your own share.
                  </small>
                )}
                {(pay || review) && (
                  <Bill
                    key={[room?.names.length, all.length].join("-")}
                    api={api}
                    slug={slug}
                    lines={all}
                    room={room}
                    clear={() => {
                      save([]);
                      if (pay) settle("latest");
                    }}
                  />
                )}
                {problem && <p role="alert">{problem}</p>}
              </div>
              {showMenu && !!all.length && (
                <ReviewLink total={estimate.total} />
              )}
            </div>
          )}
          {pay &&
            data.receipts.map((r, i) =>
              last && i === 0 ? (
                <Receipt key={r.id} receipt={r} slug={slug} api={api} />
              ) : (
                <details key={r.id}>
                  <summary>
                    Receipt #{r.id.slice(0, 8)} · {money(r.total)}
                  </summary>
                  <Receipt receipt={r} slug={slug} api={api} />
                </details>
              ),
            )}
        </>
      )}
    </div>
  );
}

function ReviewLink({ total }: { total: number }) {
  const [visible, show] = useState(false);
  useEffect(() => {
    const target = document.getElementById("estimate");
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) =>
      show(entry.isIntersecting),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return visible ? null : (
    <a className={"cta " + css.jump} href="#estimate">
      Review bill · {money(total)}
    </a>
  );
}
