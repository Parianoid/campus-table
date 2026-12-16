import { useEffect, useState, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { UsersRound, Copy, Star } from "lucide-react";
import {
  type Choice,
  type Command,
  type PlanView,
  initialChoice,
  diets,
  zones,
  windows,
} from "@/lib/consensus";
import { money } from "@/lib/campus";
import {
  areas,
  venues,
  linkTo,
  timeText,
  atTime,
  dateText,
} from "@/lib/venues";
import { hour, day, oneDay } from "@/lib/reserve";
import { front, cuisines } from "@/lib/outings";
import { Sheet } from "../shop/ui";
import "./group.css";
type Joined = Extract<PlanView, { preview: false }>;
const venue = (slug: string) => venues.find((v) => v.slug === slug)!;
function centerSelection(el: HTMLButtonElement | null) {
  if (!el?.parentElement) return;
  const rail = el.parentElement;
  rail.scrollLeft +=
    el.getBoundingClientRect().left -
    rail.getBoundingClientRect().left -
    (rail.clientWidth - el.clientWidth) / 2;
}
function Dates({ value, set }: { value: string; set: (s: string) => void }) {
  const [now] = useState(Date.now);
  return (
    <div className="cg-scroll">
      {Array.from({ length: 31 }, (_, i) => {
        const t = now + i * oneDay;
        return (
          <button
            type="button"
            className="chip"
            key={i}
            aria-pressed={day(t) === value}
            ref={day(t) === value ? centerSelection : undefined}
            onClick={() => set(day(t))}
          >
            {dateText(t)}
          </button>
        );
      })}
    </div>
  );
}
function Preferences({
  view,
  send,
  busy,
}: {
  view?: PlanView;
  send: (c: Command) => void;
  busy: boolean;
}) {
  const me = view?.me;
  const [p, set] = useState<Choice>(me ?? initialChoice);
  const [date, choose] = useState(() => view?.date ?? day(Date.now() + oneDay));
  function single(
    key: "zone" | "diet" | "area" | "from" | "until",
    list: string[],
  ) {
    return (
      <div className={key === "diet" || key === "zone" ? "wrap" : "cg-scroll"}>
        {list.map((x) => (
          <button
            type="button"
            key={x}
            className="chip"
            aria-pressed={p[key] === x}
            ref={p[key] === x ? centerSelection : undefined}
            onClick={() => set({ ...p, [key]: x })}
          >
            {x}
          </button>
        ))}
      </div>
    );
  }
  function multi(key: "places" | "cuisines", list: string[]) {
    return (
      <details>
        <summary>
          Preferred {key} · {p[key].length || "Any"}
        </summary>
        <div className="wrap">
          {list.map((x) => (
            <button
              type="button"
              className="chip"
              key={x}
              aria-pressed={p[key].includes(x)}
              onClick={() =>
                set({
                  ...p,
                  [key]: p[key].includes(x)
                    ? p[key].filter((v) => v !== x)
                    : [...p[key], x],
                })
              }
            >
              {x}
            </button>
          ))}
        </div>
      </details>
    );
  }
  const [limit, change] = useState(String(p.max / 100));
  return (
    <form
      className="stack cg-form"
      onSubmit={(e) => {
        e.preventDefault();
        send({
          action: me ? "edit" : view ? "join" : "create",
          date,
          choice: { ...p, max: Math.round(Number(limit) * 100) },
          revision: me?.revision,
        });
      }}
    >
      {view ? (
        <strong>
          {dateText(atTime(date, "12:00"))} ·{" "}
          {view.preview ? view.count : view.members.length} in the group
        </strong>
      ) : (
        <>
          <b>When are you meeting?</b>
          <Dates value={date} set={choose} />
        </>
      )}
      <div className="cg-pair">
        <label>
          Your name
          <input
            required
            maxLength={30}
            value={p.name}
            placeholder="First name"
            onChange={(e) => set({ ...p, name: e.target.value })}
          />
        </label>
        <label>
          Private limit (₹)
          <input
            type="number"
            required
            min={1}
            max={10000}
            value={limit}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      </div>
      <small>
        Only you see your limit. Invitees see your name, suggested meal,
        estimated cost, distance and votes.
      </small>
      <b>Meal preference</b>
      {single("diet", diets)}
      <b>Travel from · {p.area}</b>
      {single("area", ["Campus", ...areas])}
      <label>
        Up to {p.km} km
        <input
          type="range"
          min={1}
          max={80}
          value={p.km}
          onChange={(e) => set({ ...p, km: +e.target.value })}
        />
      </label>
      <b>Arrival from {p.from} IST</b>
      {single("from", windows)}
      <b>Until {p.until} IST</b>
      {single("until", windows)}
      <b>Required seating</b>
      {single("zone", zones)}
      {multi("places", areas)}
      {multi("cuisines", cuisines)}
      <button disabled={busy} className="cta">
        {me ? "Save preferences" : view ? "Join group" : "Create group"}
      </button>
    </form>
  );
}
const endpoint = (id: string) => "/api/consensus?id=" + encodeURIComponent(id);
async function request(id: string, c?: Command): Promise<PlanView> {
  const r = await fetch(
    endpoint(id),
    c
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(c),
        }
      : { cache: "no-store" },
  );
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Plan unavailable");
  return data;
}
export function Group() {
  const id = useSearchParams().get("id") || "";
  return <Planner key={id} id={id} />;
}
function Planner({ id }: { id: string }) {
  const [view, set] = useState<PlanView>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [sheet, show] = useState(""),
    [notice, say] = useState("");
  const router = useRouter(),
    serial = useRef(0);
  const [recent] = useState(() => {
    try {
      return localStorage.getItem("last-dining-group");
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!id) return;
    let alive = true,
      timer: number;
    async function refresh() {
      const token = ++serial.current;
      try {
        const data = await request(id);
        if (alive && serial.current === token) {
          set(data);
          say("");
        }
      } catch (e) {
        if (alive && serial.current === token)
          say(e instanceof Error ? e.message : "Reconnecting…");
      }
      if (alive) timer = window.setTimeout(refresh, 5000);
    }
    if (!busy) void refresh();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id, busy]);
  async function send(c: Command) {
    if (busy) return;
    const key = id || crypto.randomUUID();
    serial.current++;
    wait(true);
    fail("");
    try {
      const data = await request(key, c);
      try {
        localStorage.setItem("last-dining-group", key);
      } catch {}
      if (!id) router.replace("/dineout/group?id=" + key);
      else set(data);
      show("");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Connection interrupted. Retry.");
    } finally {
      wait(false);
    }
  }
  const warning = error && <p role="alert">{error}</p>;
  if (!view || view.preview)
    return (
      <div className="cg-start">
        <section>
          <UsersRound size={32} />
          <h1>A table for everyone.</h1>
          <p>
            Find a meal for each friend. Rank your favourites and book together.
          </p>
          {!id && recent && (
            <Link
              className="chip"
              href={"/dineout/group?id=" + encodeURIComponent(recent)}
            >
              Resume last plan →
            </Link>
          )}
        </section>
        <section className="panel stack">
          <h2>{id ? "You’re invited" : "Start a dining group"}</h2>
          {id && !view ? (
            notice || "Opening invitation…"
          ) : (
            <Preferences view={view} send={send} busy={busy} />
          )}
          {warning}
        </section>
      </div>
    );
  return (
    <div className="stack">
      {notice && <p role="status">{notice}</p>}
      <Lobby {...{ view, send, id, busy, show }} />
      {sheet ? (
        <Sheet title={sheet} close={() => show("")}>
          {sheet === "My preferences" ? (
            <Preferences view={view} send={send} busy={busy} />
          ) : sheet === "Invite friends" ? (
            <Invite />
          ) : (
            <Dates
              value={view.date}
              set={(date) =>
                send({ action: "date", date, revision: view.revision })
              }
            />
          )}
          {warning}
        </Sheet>
      ) : (
        warning
      )}
    </div>
  );
}
function Invite() {
  const [status, label] = useState("");
  return (
    <div className="stack cg-form">
      <p>
        Anyone with this link can join the group until it fills or you book.
        Share it privately.
      </p>
      <input
        aria-label="Invitation link"
        readOnly
        value={location.href}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="cta"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.href);
            label("Copied");
          } catch {
            label("Select and copy the link above");
          }
        }}
      >
        <Copy size={17} />
        Copy invitation
      </button>
      <p role="status">{status}</p>
    </div>
  );
}
function Lobby({
  view,
  send,
  id,
  busy,
  show,
}: {
  view: Joined;
  send: (c: Command) => void;
  id: string;
  busy: boolean;
  show: (s: string) => void;
}) {
  const { me, members, matches, booking, chosen, events, date } = view;
  const [pinned, only] = useState(false),
    [query, search] = useState("");
  const short = matches.filter((m) => m.points > 0);
  const selected = matches.find((m) => m.slug === chosen);
  const shown = (pinned ? short : matches).filter((m) =>
    venue(m.slug).name.toLowerCase().includes(query.toLowerCase()),
  );
  const votes = me.votes.filter((s) => matches.some((m) => m.slug === s));
  function rank(list: string[]) {
    send({ action: "vote", votes: list, revision: me.revision });
  }
  return (
    <>
      <div className="spread wrap">
        <h1>Our table · {dateText(atTime(date, "12:00"))}</h1>
        {!booking && (
          <div className="wrap">
            {me.host && (
              <button className="chip" onClick={() => show("Change date")}>
                Change date
              </button>
            )}
            <button className="chip" onClick={() => show("My preferences")}>
              My preferences
            </button>
            <button className="cta" onClick={() => show("Invite friends")}>
              Invite friends
            </button>
          </div>
        )}
      </div>
      <div className="cg-room">
        <div className="wrap">
          {members.map((m) => (
            <span className="cg-member" key={m.name}>
              <b>{m.name[0]}</b>
              {m.name}
              {m.going ? " ✓" : ""}
            </span>
          ))}
          <button
            className="chip"
            disabled={busy}
            aria-pressed={me.going}
            onClick={() =>
              send({
                action: "attend",
                going: !me.going,
                revision: me.revision,
              })
            }
          >
            {me.going ? "I’m going ✓" : "Confirm attendance"}
          </button>
        </div>
        <details>
          <summary aria-live="polite">{events[0]} · Activity</summary>
          {events.slice(1).map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </details>
      </div>
      {chosen && (
        <div className="panel spread wrap">
          <div>
            <h2>{venue(chosen).name}</h2>
            {booking ? (
              <p>
                {booking.status} · {dateText(booking.slot)} ·{" "}
                {timeText(booking.slot)} · {booking.seat}
              </p>
            ) : selected ? (
              <p>
                Host’s choice · {timeText(selected.time)} ·{" "}
                {view.zone || "Any seating"} · {members.length} guests
              </p>
            ) : (
              <p>Availability changed. Choose another match.</p>
            )}
          </div>
          {me.host &&
            (booking ? (
              <Link className="cta" href="/dineout/bookings">
                Open ticket
              </Link>
            ) : (
              selected && (
                <Link
                  className="cta"
                  href={
                    linkTo(venue(chosen), "reserve") +
                    "?date=" +
                    date +
                    "&guests=" +
                    members.length +
                    "&time=" +
                    hour(selected.time) +
                    "&group=" +
                    id
                  }
                >
                  Book for the group
                </Link>
              )
            ))}
        </div>
      )}
      <h2>{matches.length} places fit everyone</h2>
      <p>
        Rank up to three for 3, 2 and 1 points. Ties favour location and cuisine
        preferences, then the lower bill. Estimates include tax and one offer
        with a reservation. Check dietary requests with staff.
      </p>
      <div className="wrap cg-form">
        <input
          type="search"
          placeholder="Find a match"
          aria-label="Find a match"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <button
          className="chip"
          aria-pressed={pinned}
          onClick={() => only(!pinned)}
        >
          Compare shortlist ({short.length})
        </button>
      </div>
      {!shown.length && (
        <p className="panel">
          No places here yet. Check the exclusions below, change your
          preferences or clear your search.
        </p>
      )}
      <div className="cg-results">
        {shown.map((m) => {
          const v = venue(m.slug),
            i = votes.indexOf(m.slug);
          return (
            <article className="panel stack" key={m.slug}>
              <Link href={linkTo(v)}>
                <Image width={440} height={220} src={front(v)} alt="" />
                <h3>{v.name}</h3>
                {v.area} · {timeText(m.time)} · {m.points} pts
              </Link>
              {m.shares.map((s) => (
                <div className="spread" key={s.name}>
                  <div>
                    <strong>{s.name}</strong> · {s.km} km<p>{s.dish}</p>
                  </div>
                  <b>{money(s.amount)}</b>
                </div>
              ))}
              <div className="spread">
                <b>Total · {money(m.total)}</b>
                <small>
                  {m.code ? m.code + " −" + money(m.discount) : "No offer"} ·{" "}
                  {m.method}
                </small>
              </div>
              {!booking && (
                <div className="wrap">
                  <button
                    className="chip"
                    disabled={busy || (i < 0 && votes.length === 3)}
                    aria-pressed={i >= 0}
                    onClick={() =>
                      rank(
                        i >= 0
                          ? votes.filter((x) => x !== m.slug)
                          : [...votes, m.slug],
                      )
                    }
                  >
                    <Star key={i} size={15} />
                    {i >= 0 ? "Rank " + (i + 1) + " ×" : "Vote"}
                  </button>
                  {i > 0 && (
                    <button
                      className="action"
                      disabled={busy}
                      onClick={() =>
                        rank([m.slug, ...votes.filter((x) => x !== m.slug)])
                      }
                    >
                      Move first
                    </button>
                  )}
                  {me.host && (
                    <button
                      className="cta light"
                      disabled={busy || chosen === m.slug}
                      onClick={() =>
                        send({
                          action: "select",
                          slug: m.slug,
                          revision: view.revision,
                        })
                      }
                    >
                      {chosen === m.slug ? "Selected" : "Choose"}
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      <details className="panel">
        <summary>Why {view.rejected.length} places didn’t match</summary>
        {view.rejected.map((r) => (
          <p key={r.slug}>
            {venue(r.slug).name} · {r.reason}
          </p>
        ))}
      </details>
    </>
  );
}
