"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import {
  CalendarDays,
  Check,
  Clock3,
  ArrowLeft,
  TicketCheck,
} from "lucide-react";
import { diningBill } from "@/lib/dining";
import { Celebration } from "./celebration";
import { money, photo } from "@/lib/campus";
import { linkTo, menuFor } from "@/lib/venues";
import {
  venue,
  requests,
  slots,
  hour,
  day,
  dateLabel,
  occasions,
  seats,
  stateAt,
  upcoming,
  type Booking,
} from "@/lib/reserve";
import { Sheet } from "../shop/ui";
import {
  Calendar,
  Times,
  startTime,
  Floor,
  Notice,
  useLedger,
  type Ledger,
} from "./shared";
import c from "./reserve.module.css";
export { Staff } from "./staff";
async function report(b: Booking) {
  if (!b.group) return "";
  try {
    const res = await fetch(
      "/api/consensus?id=" + encodeURIComponent(b.group),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "booked", slug: b.slug, booking: b.id }),
      },
    );
    if (!res.ok) return (await res.json()).error || "Could not notify group.";
    return "";
  } catch {
    return "Could not notify your group. Check connectivity.";
  }
}
function Ticket({
  b,
  l,
  celebrate = false,
}: {
  b: Booking;
  l: Ledger;
  celebrate?: boolean;
}) {
  const v = venue(b.slug);
  const [qr, set] = useState("");
  const [rating, rate] = useState(b.rating ?? 0);
  const [feedback, note] = useState(b.feedback || "");
  useEffect(() => {
    if (b.seat)
      void QRCode.toDataURL(
        location.origin + "/dineout/staff/" + b.slug + "?checkin=" + b.id,
        { margin: 1, width: 220 },
      ).then(set);
  }, [b.id, b.seat, b.slug]);
  return (
    <article className={c.ticket}>
      {celebrate && (
        <div className={c.confetti}>
          {b.seat && <Celebration />}
          <TicketCheck />{" "}
          {b.seat ? "Your table is booked" : "You’re on the waitlist"}
        </div>
      )}
      <div className="spread">
        <Link href={linkTo(v)}>
          <h2>{v.name}</h2>
        </Link>
        <b>{b.status}</b>
      </div>
      <div className="spread">
        <div>
          <strong>
            {dateLabel(b.slot)} · {hour(b.slot)} IST
          </strong>
          <p>
            {b.guests} guests ·{" "}
            {b.seat
              ? b.seat +
                " · " +
                seats(b.slug).find((s) => s.id === b.seat)?.zone
              : "No table assigned yet"}
          </p>
          <p>
            {b.name} · {b.occasion} {b.offer && "· " + b.offer}
          </p>
          <p>{b.notes}</p>
        </div>
        {qr && upcoming(b) && (
          <Image
            src={qr}
            alt="Staff check-in QR"
            width={110}
            height={110}
            unoptimized
          />
        )}
      </div>
      <small>Booking ID · {b.id}</small>
      <div className={c.chips}>
        {b.status === "Seated" && (
          <Link href={linkTo(v, "table") + "?booking=" + b.id}>Open table</Link>
        )}
        {(upcoming(b) || b.status === "Seated") && (
          <Link href={linkTo(v, "pay") + "?booking=" + b.id}>Pay bill</Link>
        )}
        {upcoming(b) && (
          <Link href={"/dineout/staff/" + b.slug + "?checkin=" + b.id}>
            Staff check-in
          </Link>
        )}
        {(upcoming(b) || b.status === "Waitlisted") && (
          <>
            {b.slot > l.data!.now && (
              <Link href={linkTo(v, "reserve") + "?edit=" + b.id}>Modify</Link>
            )}
            <button
              disabled={l.busy}
              onClick={() =>
                confirm("Cancel this reservation and release its table?") &&
                void l.send(
                  { kind: "cancel", id: b.id, revision: b.revision },
                  b.slug,
                )
              }
            >
              Cancel
            </button>
          </>
        )}
        {b.group && (
          <Link href={"/dineout/group?id=" + encodeURIComponent(b.group)}>
            Dining group
          </Link>
        )}
      </div>
      {b.status === "Completed" && !b.rating && (
        <>
          <div className={c.chips}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-pressed={rating === n}
                onClick={() => rate(n)}
              >
                {n} ★
              </button>
            ))}
          </div>
          <input
            value={feedback}
            maxLength={240}
            onChange={(e) => note(e.target.value)}
            placeholder="Share feedback without personal details"
            aria-label="Review"
          />
          <button
            className="cta"
            disabled={l.busy || !rating}
            onClick={() =>
              l.send(
                {
                  kind: "rate",
                  id: b.id,
                  revision: b.revision,
                  rating,
                  notes: feedback,
                },
                b.slug,
              )
            }
          >
            Publish anonymous review
          </button>
        </>
      )}
      {b.rating && (
        <p>
          {b.rating} ★ {b.feedback}
        </p>
      )}
    </article>
  );
}
export function Bookings() {
  const l = useLedger();
  return (
    <div className={c.root}>
      <h1>Your reservations</h1>
      <Notice ledger={l} />
      {l.data?.bookings.map((b) => (
        <Ticket key={b.id} b={b} l={l} />
      ))}
      <Link className="chip" href="/dineout">
        Explore restaurants
      </Link>
    </div>
  );
}
export function Reserve({ slug }: { slug: string }) {
  const params = useSearchParams();
  return <Visit slug={slug} key={params.toString()} />;
}
function Visit({ slug }: { slug: string }) {
  const l = useLedger(slug);
  const [confirmed, set] = useState("");
  const [notice, warn] = useState("");
  const b = l.data?.bookings.find((x) => x.id === confirmed);
  async function done(ticket: Booking) {
    set(ticket.id);
    warn(ticket.status === "Waitlisted" ? "" : await report(ticket));
    window.scrollTo({ top: 0 });
  }
  return (
    <div className={c.root}>
      <Link href={linkTo(venue(slug))}>
        <ArrowLeft size={17} /> {venue(slug).name}
      </Link>
      <Notice ledger={l} />
      {b ? (
        <>
          <Ticket
            b={b}
            l={l}
            celebrate={upcoming(b) || b.status === "Waitlisted"}
          />
          {notice && (
            <p className={c.error} role="alert">
              {notice} <button onClick={() => done(b)}>Notify again</button>
            </p>
          )}
          <Link className="cta" href="/dineout/bookings">
            My bookings
          </Link>
        </>
      ) : (
        l.data && <Form slug={slug} l={l} done={done} />
      )}
    </div>
  );
}
function Form({
  slug,
  l,
  done,
}: {
  slug: string;
  l: Ledger;
  done: (b: Booking) => void;
}) {
  const q = useSearchParams();
  const data = l.data!,
    v = venue(slug);
  const prev = data.bookings.find((b) => b.id === q.get("edit"));
  const group = prev?.group || q.get("group") || "";
  const [date, pickDate] = useState(
    prev ? day(prev.slot) : startTime(data.now, slug, q.get("date")),
  );
  const [guests, party] = useState(
    prev?.guests ||
      Math.max(1, Math.min(8, parseInt(q.get("guests") || "2") || 2)),
  );
  const all = slots(slug, date, data.now);
  const [preferred, pick] = useState(
    prev?.slot || all.find((t) => hour(t) === q.get("time")) || all[0],
  );
  const time =
    all.includes(preferred) ||
    (data.hold?.slot === preferred && data.hold?.expires > data.now)
      ? preferred
      : all[0] || 0;
  const [name, identify] = useState(prev?.name || "");
  const [occasion, mark] = useState(prev?.occasion || occasions[0]);
  const [extra, choose] = useState<string[]>([]);
  const [notes, note] = useState(prev?.notes || "");
  const [review, show] = useState(false);
  const [code, select] = useState<string | undefined>(prev?.offer);
  const [elapsed, tick] = useState(0);
  useEffect(() => {
    let n = 0;
    const timer = setInterval(() => tick(++n), 1000);
    return () => clearInterval(timer);
  }, [data]);
  const held = data.hold;
  const seconds = held
    ? Math.ceil((held.expires - data.now) / 1000) - elapsed
    : 0;
  const current =
    held &&
    held.slot === time &&
    held.guests === guests &&
    seconds > 0 &&
    held.edit === (prev?.id || "")
      ? held
      : undefined;
  const selected = seats(slug).find((s) => s.id === current?.seat);
  const spaces = data.spaces.filter(
    (x) => !(x.slot === prev?.slot && x.seat === prev?.seat),
  );
  const wait =
    !!time &&
    !seats(slug).some((s) => stateAt(s, time, guests, spaces) === "Available");
  const top = menuFor(v).sort((a, b) => b.reviews - a.reviews)[0];
  const bill = diningBill(slug, [{ id: top.id, qty: guests }], {
    time: time || data.now,
    guests,
    booked: true,
    birthday: occasion === "Birthday",
    method: "UPI",
    code,
  });
  const selection = {
    id: prev?.id,
    revision: prev?.revision,
    slot: time,
    guests,
  };
  const instructions = [...extra, notes.trim()].filter(Boolean).join(" · ");
  function release() {
    if (held) void l.send({ kind: "release", id: held.id });
  }
  async function submit() {
    const result = await l.send({
      ...selection,
      kind: wait ? "wait" : "book",
      name,
      occasion,
      notes: instructions,
      group,
      offer: bill.code,
      hold: current?.id,
      seat: current?.seat,
    });
    show(false);
    const ticket = result?.bookings.find(
      (x) =>
        x.slot === time && x.status !== "Cancelled" && x.status !== "Completed",
    );
    if (ticket) done(ticket);
  }
  if (q.get("edit") && !prev)
    return <p>Open this reservation in its original browser.</p>;
  return (
    <>
      <h1>{prev ? "Modify reservation" : "Book a table"}</h1>
      <div className={c.layout}>
        <div className={c.panel}>
          <h2>When are you visiting?</h2>
          <Calendar
            now={data.now}
            date={date}
            change={(d) => {
              release();
              pickDate(d);
              pick(0);
            }}
          />
          <h3>Guests</h3>
          <div className={c.chips}>
            {Array.from({ length: 8 }, (_, i) => (
              <button
                key={i}
                aria-pressed={i + 1 === guests}
                onClick={() => {
                  release();
                  party(i + 1);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <h3>Arrival · IST</h3>
          <Times
            key={date}
            now={data.now}
            slug={slug}
            date={date}
            time={time}
            set={(t) => {
              release();
              pick(t);
            }}
          />
          <h2>Choose your table</h2>
          <Floor
            time={time}
            guests={guests}
            slug={slug}
            busy={l.busy}
            spaces={spaces}
            selected={current?.seat || ""}
            choose={(seat) => l.send({ ...selection, seat, kind: "hold" })}
          />
          {wait && (
            <p role="status">
              Full at this time. Join the waitlist to request an opening.
            </p>
          )}
          <h2>About your visit</h2>
          <label>
            Guest name
            <input
              maxLength={60}
              value={name}
              placeholder="First name"
              onChange={(e) => identify(e.target.value)}
            />
          </label>
          <div className={c.chips}>
            {occasions.map((o) => (
              <button
                key={o}
                aria-pressed={occasion === o}
                onClick={() => mark(o)}
              >
                {o}
              </button>
            ))}
          </div>
          <h3>Special requests</h3>
          <div className={c.chips}>
            {requests.map((r) => (
              <button
                key={r}
                aria-pressed={extra.includes(r)}
                onClick={() =>
                  choose(
                    extra.includes(r)
                      ? extra.filter((x) => x !== r)
                      : [...extra, r],
                  )
                }
              >
                {r}
              </button>
            ))}
          </div>
          <input
            maxLength={280}
            value={notes}
            placeholder="Anything else? Requests are subject to confirmation"
            aria-label="Additional requests"
            onChange={(e) => note(e.target.value)}
          />
        </div>
        <aside className={c.summary}>
          <Image
            src={photo(v.image)}
            alt={v.cuisine}
            width={480}
            height={200}
          />
          <h2>{v.name}</h2>
          <p>
            <CalendarDays size={17} />{" "}
            {time
              ? dateLabel(time) + " · " + hour(time) + " IST"
              : "Choose a date"}{" "}
            · {guests} guests
          </p>
          <strong aria-live="polite">
            {selected
              ? selected.id + " · " + selected.zone
              : wait
                ? "Waitlist"
                : "Select an available table"}
          </strong>
          {selected && (
            <small>
              <Clock3 size={14} /> Held for {seconds}s
            </small>
          )}
          <h3>Dining offers</h3>
          <small>
            Preview based on {guests} × {top.name} paid by UPI. Eligibility is
            checked again on your actual bill.
          </small>
          <div className={c.chips}>
            <button aria-pressed={!bill.code} onClick={() => select("")}>
              No offer
            </button>
            {bill.offers
              .filter((o) => !o.reason)
              .map((o) => (
                <button
                  key={o.code}
                  aria-pressed={o.code === bill.code}
                  onClick={() => select(o.code)}
                >
                  {o.code} −{money(o.savings)}
                </button>
              ))}
          </div>
          <details>
            <summary>Eligibility & exclusions</summary>
            {bill.offers.map((o) => (
              <p key={o.code}>
                {o.code} · {o.title}
                {o.reason ? " · " + o.reason : ""}
              </p>
            ))}
          </details>
          <div className="spread">
            <span>Estimate incl. tax</span>
            <strong>{money(bill.total)}</strong>
          </div>
          <button
            disabled={l.busy || !time || (!current && !wait) || !name.trim()}
            className="cta"
            onClick={() => show(true)}
          >
            {wait ? "Review waitlist request" : "Review booking"}
          </button>
          <small>No charge today. Simulated reservations only.</small>
        </aside>
      </div>
      {review && (
        <Sheet title="Review your visit" close={() => show(false)}>
          <h2>{v.name}</h2>
          <p>
            {dateLabel(time)} · {hour(time)} IST · 90 minutes
          </p>
          <p>
            {name} · {guests} guests · {occasion}
          </p>
          <strong>
            {wait
              ? "Waitlist · no assigned seat"
              : selected
                ? selected.id +
                  " · " +
                  selected.zone +
                  " · held for " +
                  seconds +
                  "s"
                : "Hold expired. Reselect a table."}
          </strong>
          <p>{instructions}</p>
          <p>
            {bill.code || "No offer"} · estimated {money(bill.total)}. Only the
            actual bill determines final savings.
          </p>
          <button
            className="cta"
            disabled={l.busy || (!wait && !current)}
            onClick={submit}
          >
            <Check size={17} />
            {wait ? "Join waitlist" : "Confirm demo booking"}
          </button>
        </Sheet>
      )}
    </>
  );
}
