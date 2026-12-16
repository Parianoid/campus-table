"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { venues } from "@/lib/venues";
import {
  day,
  venue,
  dateLabel,
  hour,
  slots,
  upcoming,
  type Booking,
  seats,
} from "@/lib/reserve";
import {
  useLedger,
  Notice,
  Floor,
  Calendar,
  Times,
  type Ledger,
} from "./shared";
import c from "./reserve.module.css";
import { Kitchen } from "../dining/kitchen";
export function Staff({ slug }: { slug: string }) {
  const l = useLedger(slug, true);
  const [pin, enter] = useState("");
  const v = venue(slug);
  return (
    <div className={c.root}>
      <div className="spread">
        <h1>{v.name}</h1>
        <Link href="/dineout/bookings">Bookings</Link>
      </div>
      <details>
        <summary>Switch restaurant</summary>
        <div className={c.chips}>
          {venues.map((r) => (
            <Link key={r.slug} href={"/dineout/staff/" + r.slug}>
              {r.name}
            </Link>
          ))}
        </div>
      </details>
      <Notice ledger={l} />
      {l.data &&
        (l.data.configured && !l.data.staff ? (
          <form
            className={c.panel}
            onSubmit={(e) => {
              e.preventDefault();
              void l.send({ pin });
              enter("");
            }}
          >
            <label>
              Merchant PIN
              <input
                type="password"
                autoComplete="off"
                required
                value={pin}
                onChange={(e) => enter(e.target.value)}
              />
            </label>
            <button disabled={l.busy} className="cta">
              Unlock
            </button>
          </form>
        ) : (
          <Desk l={l} slug={slug} />
        ))}
    </div>
  );
}
function Desk({ l, slug }: { l: Ledger; slug: string }) {
  const q = useSearchParams();
  const { bookings, spaces, now, staff } = l.data!;
  const focus = bookings.find((b) => b.id === q.get("checkin"));
  const initialSlot = focus && focus.slot > now ? focus.slot : 0;
  const [date, choose] = useState(day(initialSlot || now));
  const [slot, pick] = useState(initialSlot);
  const [id, assign] = useState("");
  const target = bookings.find((b) => b.id === id);
  const time = target?.slot || slot || slots(slug, date, now)[0] || 0;
  const current = bookings.filter((b) => b.status === "Seated");
  const wait = bookings.filter((b) => b.status === "Waitlisted");
  const upcomingVisits = bookings
    .filter((b) => upcoming(b))
    .sort((a, b) => a.slot - b.slot);
  const history = bookings.filter((b) =>
    ["Completed", "Cancelled", "Missed"].includes(b.status),
  );
  const total = seats(slug).reduce((n, t) => n + t.capacity, 0);
  function entry(b: Booking) {
    const change = (kind: string) =>
      l.send({ kind, id: b.id, revision: b.revision });
    return (
      <article className={c.panel} key={b.id}>
        <div className="spread">
          <h3>
            {b.name} · {b.guests} guests
          </h3>
          <strong>
            {b.seat} {b.status}
          </strong>
        </div>
        <p>
          {dateLabel(b.slot)} · {hour(b.slot)} IST · {b.occasion} {b.offer}
        </p>
        <p>{b.notes}</p>
        <small>#{b.id.slice(0, 8)}</small>
        {b.rating && (
          <p>
            {b.rating} ★ {b.feedback}
          </p>
        )}
        <div className={c.chips}>
          {b.status === "Confirmed" && (
            <button disabled={l.busy} onClick={() => change("accept")}>
              Accept
            </button>
          )}
          {upcoming(b) && (
            <button disabled={l.busy} onClick={() => change("seat")}>
              {b.slot < now ? "Seat late arrival" : "Check in & seat"}
            </button>
          )}
          {(upcoming(b) || b.status === "Waitlisted") && (
            <>
              <button
                disabled={l.busy}
                onClick={() => {
                  assign(b.id);
                  document.getElementById("seating")?.scrollIntoView();
                }}
              >
                Assign table
              </button>
              <button
                disabled={l.busy}
                onClick={() =>
                  confirm("Cancel this reservation?") && void change("cancel")
                }
              >
                Cancel
              </button>
            </>
          )}
          {b.status === "Seated" && (
            <button disabled={l.busy} onClick={() => change("complete")}>
              Complete & release
            </button>
          )}
        </div>
      </article>
    );
  }
  const other = (b: Booking) => b.id !== focus?.id;
  return (
    <>
      {staff ? (
        <button className="chip" onClick={() => l.send({ pin: "" })}>
          Lock workspace
        </button>
      ) : (
        <p>
          Demo workspace · Only this device’s bookings and dining sessions are
          manageable. Merchant PIN access is not configured.
        </p>
      )}
      {focus && entry(focus)}
      <div className={c.layout}>
        <div id="seating" className={c.panel}>
          <h2>Dining room</h2>
          <p>
            {current.reduce((n, b) => n + b.guests, 0)} of {total} seats in use
            · {wait.length} waiting
          </p>
          {target ? (
            <div className="spread">
              <h3>
                Assign {target.name} · {dateLabel(time)} {hour(time)}
              </h3>
              <button className="chip" onClick={() => assign("")}>
                Exit
              </button>
            </div>
          ) : (
            <>
              <Calendar
                date={date}
                now={now}
                change={(d) => {
                  choose(d);
                  pick(0);
                }}
              />
              <Times
                key={date}
                now={now}
                slug={slug}
                date={date}
                time={time}
                set={pick}
              />
              {staff && (
                <small>
                  Select an available table to close it for 90 minutes. Select
                  its original time to reopen.
                </small>
              )}
            </>
          )}
          <Floor
            time={time}
            guests={target?.guests || 1}
            selected={target?.seat || ""}
            manage={staff && !target}
            spaces={spaces}
            busy={l.busy || (!target && !staff)}
            slug={slug}
            choose={async (seat) => {
              if (target) {
                if (
                  await l.send({
                    kind: "assign",
                    id: target.id,
                    revision: target.revision,
                    seat,
                  })
                )
                  assign("");
              } else if (staff)
                await l.send({ kind: "block", seat, slot: time });
            }}
          />
        </div>
        <div className={c.list}>
          <h2>Today · {dateLabel(now)}</h2>
          {upcomingVisits
            .filter((b) => other(b) && day(b.slot) === day(now))
            .map(entry)}
          {current.filter(other).map(entry)}
          {!current.length &&
            !upcomingVisits.some((b) => day(b.slot) === day(now)) && (
              <p>No active tables today.</p>
            )}
          <h3>Upcoming</h3>
          {upcomingVisits
            .filter((b) => other(b) && day(b.slot) !== day(now))
            .map(entry)}
          <h3>Waitlist · {wait.length}</h3>
          {wait.filter(other).reverse().map(entry)}
          <details>
            <summary>History & reviews ({history.length})</summary>
            {history.filter(other).map(entry)}
          </details>
        </div>
      </div>
      <Kitchen slug={slug} />
    </>
  );
}
