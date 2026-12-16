"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Accessibility,
  DoorOpen,
  UsersRound,
  Check,
  Clock3,
  LockKeyhole,
  X,
} from "lucide-react";
import type { Action } from "@/lib/reserve-store";
import {
  day,
  oneDay,
  minute,
  dateLabel,
  slots,
  seats,
  stateAt,
  hour,
  meal,
  type Space,
  type Snapshot,
} from "@/lib/reserve";
import c from "./reserve.module.css";

export function useLedger(slug = "", staff = false) {
  const url =
    "/api/reserve?slug=" + encodeURIComponent(slug) + (staff ? "&staff=1" : "");
  const [data, set] = useState<Snapshot>();
  const [error, alert] = useState("");
  const [busy, lock] = useState(false);
  const sequence = useRef(0);
  const pending = useRef(false);
  const retry = useRef({ key: "", operation: "" });
  const send = useCallback(
    async (input?: Action | { pin: string }, merchant?: string) => {
      if (pending.current) return;
      const id = ++sequence.current;
      if (input) {
        pending.current = true;
        lock(true);
        alert("");
      }
      const serialized = JSON.stringify(input);
      if (input && retry.current.key !== serialized)
        retry.current = { key: serialized, operation: crypto.randomUUID() };
      try {
        const branch = !slug && merchant;
        const response = await fetch(
          branch ? url + encodeURIComponent(branch) : url,
          {
            cache: "no-store",
            signal: AbortSignal.timeout(14000),
            ...(input
              ? {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(
                    "pin" in input
                      ? input
                      : { operation: retry.current.operation, action: input },
                  ),
                }
              : {}),
          },
        );
        const json = await response.json();
        if (id !== sequence.current) return;
        if (!response.ok) {
          alert(json.error || "Try again shortly.");
          return;
        }
        if (input) retry.current.key = "";
        set((prev) =>
          branch && prev
            ? {
                ...prev,
                bookings: prev.bookings.map(
                  (b) =>
                    (json as Snapshot).bookings.find(
                      (item) => item.id === b.id,
                    ) ?? b,
                ),
              }
            : json,
        );
        alert((e) => (e.startsWith("Connection") ? "" : e));
        return json as Snapshot;
      } catch {
        alert("Connection lost. Retry when online.");
      } finally {
        if (input) {
          pending.current = false;
          lock(false);
        }
      }
    },
    [url, slug],
  );
  useEffect(() => {
    const first = window.setTimeout(() => void send(), 0);
    const timer = setInterval(() => {
      if (!document.hidden) void send();
    }, 8000);
    const wake = () => void send();
    window.addEventListener("online", wake);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("online", wake);
    };
  }, [send]);
  return { data, error, busy, send, alert };
}
export type Ledger = ReturnType<typeof useLedger>;
export function Notice({ ledger: l }: { ledger: Ledger }) {
  return l.error ? (
    <p className={c.error} role="alert">
      {l.error}{" "}
      <button
        onClick={() => {
          l.alert("");
          void l.send();
        }}
      >
        Refresh
      </button>
    </p>
  ) : !l.data ? (
    <div className="skeleton">Finding tables…</div>
  ) : null;
}
export function Calendar({
  now,
  date,
  change,
}: {
  now: number;
  date: string;
  change: (date: string) => void;
}) {
  const first = Date.parse(day(now) + "T00:00:00+05:30");
  return (
    <div className={c.calendar} aria-label="Dining dates">
      {Array.from({ length: 31 }, (_, i) => {
        const d = first + i * oneDay;
        return (
          <button
            key={d}
            ref={(el) => {
              if (
                el &&
                day(d) === date &&
                el.parentElement &&
                el.offsetLeft - el.parentElement.scrollLeft >
                  el.parentElement.clientWidth - 70
              )
                el.parentElement.scrollLeft = el.offsetLeft - 15;
            }}
            aria-label={dateLabel(d)}
            aria-pressed={day(d) === date}
            onClick={() => change(day(d))}
          >
            <small>{i === 0 ? "Today" : dateLabel(d).split(",")[0]}</small>
            <strong>{day(d).slice(-2)}</strong>
            {new Date(d).toLocaleDateString("en-IN", {
              month: "short",
              timeZone: "Asia/Kolkata",
            })}
          </button>
        );
      })}
    </div>
  );
}
export function Times({
  slug,
  date,
  time,
  now,
  set,
}: {
  slug: string;
  date: string;
  time: number;
  now: number;
  set: (slot: number) => void;
}) {
  const all = slots(slug, date, now);
  const groups: string[] = [...new Set(all.map(meal))];
  const [choice, pick] = useState("");
  const current = groups.includes(choice)
    ? choice
    : time
      ? meal(time)
      : groups[0];
  return all.length ? (
    <>
      <div className={c.chips}>
        {groups.map((g) => (
          <button
            key={g}
            aria-pressed={g === current}
            onClick={() => {
              pick(g);
              set(all.find((t) => meal(t) === g)!);
            }}
          >
            {g}
          </button>
        ))}
      </div>
      <div className={c.chips}>
        {all
          .filter((t) => meal(t) === current)
          .map((t) => (
            <button key={t} onClick={() => set(t)} aria-pressed={t === time}>
              {hour(t)}
            </button>
          ))}
      </div>
    </>
  ) : (
    <p>No more service today. Try another date.</p>
  );
}
export function Floor({
  slug,
  spaces,
  time,
  guests,
  selected,
  choose,
  manage = false,
  busy = false,
}: {
  slug: string;
  spaces: Space[];
  time: number;
  guests: number;
  selected: string;
  choose: (id: string) => void;
  manage?: boolean;
  busy?: boolean;
}) {
  return (
    <div>
      <div className={c.map}>
        <div className={c.route}>
          <DoorOpen size={16} /> Entrance <span /> <Accessibility size={17} />{" "}
          Clear aisle <span />
        </div>
        {seats(slug).map((s) => {
          const state =
            s.id === selected ? "Selected" : stateAt(s, time, guests, spaces);
          const Icon = {
            Selected: Check,
            Held: Clock3,
            Reserved: LockKeyhole,
            Unavailable: X,
            Available: UsersRound,
          }[state];
          return (
            <button
              type="button"
              disabled={
                busy ||
                !time ||
                !(state === "Available" || (manage && state === "Unavailable"))
              }
              className={c.table}
              key={s.id}
              aria-label={
                s.id + " " + s.zone + " · " + s.capacity + " seats · " + state
              }
              aria-pressed={s.id === selected}
              data-state={state}
              style={{ left: s.x / 4.4 + "%", top: s.y / 2.55 + "%" }}
              onClick={() => choose(s.id)}
            >
              <b>
                {s.id} <Icon size={13} /> {s.capacity}
              </b>
              <small>{s.zone}</small>
              {Array.from({ length: s.capacity }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left:
                      (((i % (s.capacity / 2)) + 0.5) * 200) / s.capacity + "%",
                    top: i < s.capacity / 2 ? "-7px" : "100%",
                  }}
                />
              ))}
            </button>
          );
        })}
      </div>
      <div className={c.legend}>
        <span>
          <UsersRound /> Available
        </span>
        <span>
          <Check /> Selected
        </span>
        <span>
          <LockKeyhole /> Reserved
        </span>
        <span>
          <Clock3 /> Held
        </span>
        <span>
          <X /> Unavailable
        </span>
      </div>
      <small>
        Illustrative floor plan. Numbers after symbols show seat counts. Confirm
        access needs directly with the venue.
      </small>
    </div>
  );
}
export function startTime(now: number, slug: string, query: string | null) {
  if (
    query &&
    /^\d{4}-\d{2}-\d{2}$/.test(query) &&
    query >= day(now) &&
    query <= day(now + 30 * oneDay)
  )
    return query;
  return slots(slug, day(now), now + minute).length
    ? day(now)
    : day(now + oneDay);
}
