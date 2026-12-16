import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Heart,
  Share2,
  Images,
  X,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  Navigation,
  BadgePercent,
} from "lucide-react";
import {
  venues,
  linkTo,
  menuFor,
  distance,
  originFor,
  timeText,
  dateText,
  atTime,
  type Venue,
} from "@/lib/venues";
import { front, scene, results, createFilters } from "@/lib/outings";
import { money, photo } from "@/lib/campus";
import { open } from "@/lib/basket";
import { hour } from "@/lib/reserve";
import { diningOffers } from "@/lib/dining";
import { usePlan } from "./preferences";
import { Card, Rail, Comparison } from "./cards";
import "./place.css";

function photos(v: Venue) {
  const menu = menuFor(v);
  return [
    { group: "Interiors", src: front(v), name: "Dining room" },
    { group: "Food", src: photo(v.image), name: v.cuisine },
    {
      group: "Seating",
      src: scene([7, 18, 25][v.layout]),
      name: "Table setting",
    },
    {
      group: "Ambience",
      src: scene(v.seating.includes("Outdoor") ? 16 : 27),
      name: "Evening atmosphere",
    },
    {
      group: "Exterior",
      src: scene([22, 28, 10][v.layout]),
      name: "Street view",
    },
    ...menu.map((d) => ({
      group: "Menu",
      src: photo(d.image),
      name: d.name + " · " + money(d.price),
    })),
  ];
}
function Album({ v }: { v: Venue }) {
  const list = photos(v);
  const [filter, select] = useState("All");
  const album = list.filter((p) => filter === "All" || p.group === filter);
  const [i, pick] = useState(0),
    [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    touch = useRef(0);
  const go = (n: number) => {
    pick((n + album.length) % album.length);
    setZoom(false);
  };
  const current = album[i];
  return (
    <section className="stack">
      <div className="wrap">
        {["All", ...new Set(list.map((p) => p.group))].map((g) => (
          <button
            className="chip"
            aria-pressed={filter === g}
            key={g}
            onClick={() => {
              select(g);
              go(0);
            }}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="dp-grid">
        {album.map((p, n) => (
          <button
            key={p.name}
            onClick={() => {
              go(n);
              dialog.current?.showModal();
            }}
          >
            <Image width={540} height={390} src={p.src} alt="" />
            {p.name}
          </button>
        ))}
      </div>
      <dialog
        className="dp-light"
        aria-label="Photo viewer"
        ref={dialog}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(i + 1);
          if (e.key === "ArrowLeft") go(i - 1);
        }}
      >
        <div className="spread">
          <button
            className="circle"
            aria-label="Previous photo"
            onClick={() => go(i - 1)}
          >
            <ChevronLeft />
          </button>
          <b aria-live="polite">
            {i + 1} / {album.length} · {current.name}
          </b>
          <button
            className="circle"
            aria-label="Next photo"
            onClick={() => go(i + 1)}
          >
            <ChevronRight />
          </button>
          <button
            className="circle"
            aria-label="Zoom photo"
            aria-pressed={zoom}
            onClick={() => setZoom(!zoom)}
          >
            <ZoomIn />
          </button>
          <button
            className="circle"
            aria-label="Close viewer"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div
          className="dp-zoom"
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - touch.current;
            if (!zoom && Math.abs(dx) > 40) go(i - Math.sign(dx));
          }}
        >
          <button
            aria-label="Toggle zoom"
            onClick={() => setZoom(!zoom)}
            style={{ width: zoom ? "200%" : "100%" }}
          >
            <Image
              key={current.name}
              width={1400}
              height={900}
              src={current.src}
              alt={current.name}
              style={{ height: zoom ? "auto" : "62dvh" }}
            />
          </button>
        </div>
        <div className="dp-thumbs">
          {album.map((p, n) => (
            <button key={p.name} aria-pressed={i === n} onClick={() => go(n)}>
              <Image width={76} height={54} src={p.src} alt={p.name} />
            </button>
          ))}
        </div>
      </dialog>
    </section>
  );
}
function Feedback({ slug }: { slug: string }) {
  const [items, set] = useState<
      { rating: number; feedback: string }[] | null
    >(),
    [retry, refresh] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch("/api/reserve?reviews=" + slug)
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (alive) set(data.reviews);
      })
      .catch(() => {
        if (alive) set(null);
      });
    return () => {
      alive = false;
    };
  }, [slug, retry]);
  return (
    <section className="stack">
      <h2>From completed visits</h2>
      {items === undefined ? (
        "Loading reviews…"
      ) : items === null ? (
        <button className="chip" onClick={() => refresh(retry + 1)}>
          Retry loading reviews
        </button>
      ) : items.length ? (
        items.map((r, i) => (
          <blockquote key={i} className="panel">
            <b>★ {r.rating} · Demo visit</b>
            <p>{r.feedback}</p>
          </blockquote>
        ))
      ) : (
        <p>
          No guest reviews yet. Rate your visit from Bookings after your meal.
        </p>
      )}
      <Link className="action" href="/dineout/bookings">
        My bookings →
      </Link>
    </section>
  );
}
export function Place({ slug, tab }: { slug: string; tab: string }) {
  const { f, available, now, pending, failed, saved, toggleSaved, remember } =
    usePlan();
  const v = venues.find((a) => a.slug === slug)!;
  const [share, label] = useState("");
  useEffect(() => {
    try {
      const list = [
        slug,
        ...(
          JSON.parse(localStorage.getItem("dine-recent") || "[]") as string[]
        ).filter((s) => s !== slug),
      ].slice(0, 16);
      localStorage.setItem("dine-recent", JSON.stringify(list));
      remember(list);
    } catch {}
  }, [slug, remember]);
  const url = (page = "") => linkTo(v, page);
  const reserve = url("reserve") + "?date=" + f.date + "&guests=" + f.guests;
  const all = results({ ...createFilters(), guests: f.guests }, available, now);
  const nearby = all
    .filter((x) => x.v !== v)
    .sort((a, b) => distance(v, a.v) - distance(v, b.v))
    .slice(0, 6);
  const times = available[slug] ?? [];
  const active = saved.includes(slug);
  return (
    <div className="dp">
      {tab === "overview" && (
        <Link href={url("photos")} className="dp-cover">
          {photos(v)
            .slice(0, 3)
            .map((p) => (
              <Image
                key={p.name}
                src={p.src}
                width={1000}
                height={620}
                alt={p.name}
              />
            ))}
          <b className="chip">
            <Images size={17} />
            All photos
          </b>
        </Link>
      )}
      <div className="dp-info">
        <div>
          <h1>{v.name}</h1>
          <p>
            {v.cuisine} · {money(v.priceForTwo)} for two
          </p>
        </div>
        <div className="row">
          {[v.diningRating, v.rating].map((r, i) => (
            <span key={i}>
              <b className="stars">★ {r.toFixed(1)}</b> {i ? "Food" : "Dining"}
            </span>
          ))}
        </div>
      </div>
      <small className="muted">
        Illustrative photography and ratings · {v.reviews} sample food ratings ·
        Simulated venue
      </small>
      <nav className="dp-tabs">
        {["overview", "menu", "photos", "reviews", "table"].map((t) => (
          <Link
            aria-current={t === tab ? "page" : undefined}
            key={t}
            href={url(t === "overview" ? "" : t)}
          >
            {t === "table" ? "At table" : t}
          </Link>
        ))}
      </nav>
      {tab === "photos" ? (
        <Album v={v} />
      ) : tab === "reviews" ? (
        <Feedback slug={slug} />
      ) : (
        <>
          <div className="dp-columns">
            <section className="stack">
              <h2>Plan your visit</h2>
              <strong>
                {open(v, now) ? "Open now" : "Closed"} ·{" "}
                {v.open === 0 && v.close === 24
                  ? "24 hours"
                  : v.open + ":00 – " + v.close + ":00 IST"}
              </strong>
              <p>
                {v.address} · {distance(v, originFor(f.area))} km from{" "}
                {f.area === "Mumbai" ? "campus" : f.area}
              </p>
              <a
                className="action row"
                target="_blank"
                rel="noreferrer"
                href={
                  "https://www.openstreetmap.org/directions?to=" +
                  v.lat +
                  "%2C" +
                  v.lng
                }
              >
                <Navigation size={16} /> Directions to approximate pin
              </a>
              <div className="wrap">
                {[...v.facilities, ...v.seating].map((x) => (
                  <span className="chip" key={x}>
                    {x}
                  </span>
                ))}
              </div>
            </section>
            <section className="panel stack">
              <h2>Find a table</h2>
              <p>
                {dateText(atTime(f.date, "12:00"))} · {f.guests} guests
              </p>
              <div className="wrap">
                {pending
                  ? "Checking availability…"
                  : failed
                    ? "Availability temporarily unavailable"
                    : times.length
                      ? times.slice(0, 6).map((t) => (
                          <Link
                            className="chip"
                            key={t}
                            href={reserve + "&time=" + hour(t)}
                          >
                            {timeText(t)}
                          </Link>
                        ))
                      : "No matching tables. Try a different time or join the waitlist."}
              </div>
              <Link className="action" href={reserve + "&time=" + f.time}>
                All dates and seating →
              </Link>
              <Link href="/dineout/group">Plan with friends →</Link>
            </section>
          </div>
          <section className="stack">
            <h2>Dining offers</h2>
            <p>
              Choose one per bill. Check eligibility with your actual items
              before paying.
            </p>
            <div className="dp-deals">
              {diningOffers(slug).map((d) => (
                <details key={d.code}>
                  <summary>
                    <BadgePercent size={20} /> {d.title.split(" · ")[0]}
                  </summary>
                  <p>{d.title}</p>
                  <Link className="action" href={url("pay")}>
                    Check {d.code} →
                  </Link>
                </details>
              ))}
            </div>
          </section>
          <div className="spread">
            <h2>Popular dishes</h2>
            <Link className="action" href={url("menu")}>
              Full menu →
            </Link>
          </div>
          <div className="dp-grid">
            {menuFor(v)
              .sort((a, b) => Number(b.rating) - Number(a.rating))
              .slice(0, 4)
              .map((d) => (
                <Link key={d.id} href={url("menu")}>
                  <Image width={400} height={300} alt="" src={photo(d.image)} />
                  {d.name} · {money(d.price)}
                </Link>
              ))}
          </div>
          <Rail title="More places nearby">
            {nearby.map((entry) => (
              <Card key={entry.v.slug} entry={entry} />
            ))}
          </Rail>
          <Comparison all={all} />
          <Link className="muted" href={"/dineout/staff/" + slug}>
            Restaurant staff workspace →
          </Link>
        </>
      )}
      <div className="dp-dock">
        <button
          className="circle"
          aria-label="Save restaurant"
          aria-pressed={active}
          onClick={() => toggleSaved(slug)}
        >
          <Heart size={20} fill={active ? "currentColor" : "none"} />
        </button>
        <button
          className="circle"
          aria-label="Share restaurant"
          onClick={async () => {
            try {
              if (navigator.share)
                await navigator.share({ title: v.name, url: location.href });
              else {
                await navigator.clipboard.writeText(location.href);
                label("Link copied");
              }
            } catch {
              label("Share this page from your browser");
            }
          }}
        >
          <Share2 size={18} />
        </button>
        <Link className="chip" href={url("menu")}>
          Menu
        </Link>
        <Link className="chip" href={url("pay")}>
          Pay bill
        </Link>
        <Link className="cta" href={reserve + "&time=" + f.time}>
          Book a table
        </Link>
        {share && (
          <button role="status" onClick={() => label("")}>
            {share} ×
          </button>
        )}
      </div>
    </div>
  );
}
