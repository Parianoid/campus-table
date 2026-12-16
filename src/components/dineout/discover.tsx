import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import {
  Search,
  Map as MapIcon,
  List,
  ArrowRight,
  X,
  Heart,
} from "lucide-react";
import {
  collections,
  createFilters,
  cuisines,
  results,
  scene,
  type Listing,
} from "@/lib/outings";
import { Card, Comparison, Rail } from "./cards";
import { usePlan, PlanBar } from "./preferences";
import { Empty } from "../shop/ui";
const VenueMap = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className="skeleton">Opening map…</div>,
});
const campaigns = [
  [
    5,
    "A table for everyone.",
    "Match your group’s diets and budgets before you book.",
    "Plan with friends",
    "/dineout/group",
  ],
  [
    3,
    "Dinner with a view.",
    "Explore rooftop seating and check the next available table.",
    "Explore rooftops",
    "/dineout/discover?collection=Rooftop+restaurants",
  ],
  [
    17,
    "Bring your student ID.",
    "Get 25% off qualifying bills from ₹250. Save up to ₹250.",
    "Find student deals",
    "/dineout/discover?collection=Student+specials",
  ],
] as const;
function Promo() {
  const [i, set] = useState(0);
  const [image, title, text, cta, href] = campaigns[i];
  return (
    <section className="do-hero" aria-label="Featured collections">
      <Image
        key={i}
        src={scene(image)}
        width={1200}
        height={650}
        alt=""
        priority
      />
      <div key={title}>
        <h1>{title}</h1>
        <p>{text}</p>
        <Link className="cta" href={href}>
          {cta}
          <ArrowRight size={17} />
        </Link>
      </div>
      <aside>
        {campaigns.map((c, n) => (
          <button
            key={n}
            aria-label={c[1]}
            aria-pressed={n === i}
            onClick={() => set(n)}
          />
        ))}
      </aside>
    </section>
  );
}
const collectionLink = (label: string) =>
  "/dineout/discover?collection=" + encodeURIComponent(label);
function Shelf({ name, list }: { name: string; list: Listing[] }) {
  if (!list.length) return null;
  return (
    <Rail
      title={name}
      href={
        name === "Saved restaurants"
          ? "/dineout/saved"
          : name === "Recently viewed"
            ? undefined
            : collectionLink(name)
      }
    >
      {list.slice(0, 9).map((entry) => (
        <Card key={entry.v.slug} entry={entry} />
      ))}
    </Rail>
  );
}
export function Discover({ section }: { section: string }) {
  const { f, apply, available, pending, failed, now, saved, recent } =
    usePlan();
  const [map, setMap] = useState(false);
  const [limit, more] = useState(12);
  const [text, setText] = useState(f.q);
  const home = section === "home",
    favorites = section === "saved";
  const list = useMemo(() => results(f, available, now), [f, available, now]);
  const all = useMemo(
    () =>
      results(
        { ...createFilters(), guests: f.guests, area: "Mumbai", date: f.date },
        available,
        now,
      ),
    [f, available, now],
  );
  const display = favorites
    ? list.filter((x) => saved.includes(x.v.slug))
    : list;
  const cheap = [...list].sort(
    (a, b) =>
      a.estimate.total / a.v.diningRating - b.estimate.total / b.v.diningRating,
  );
  return (
    <>
      <div className="do-searchbar">
        <form
          role="search"
          action="/dineout/discover"
          onSubmit={(e) => {
            if (!home) {
              e.preventDefault();
              apply({ q: f.q.trim() });
            }
          }}
        >
          <Search size={19} />
          <input
            aria-label="Find restaurants"
            type="search"
            name="q"
            value={home ? text : f.q}
            onChange={(e) => {
              if (home) setText(e.target.value);
              else apply({ q: e.target.value });
            }}
            placeholder="Restaurant, dish or area"
          />
          {home && (
            <button aria-label="Search restaurants">
              <ArrowRight size={18} />
            </button>
          )}
        </form>
        <PlanBar full={!home} />
      </div>
      {failed && (
        <p role="status">
          Live availability unavailable. Retry on the booking page.
        </p>
      )}
      {home ? (
        <>
          <Promo />
          <Rail title="Find your kind of place" href="/dineout/discover">
            {collections.map(([label, image]) => (
              <Link
                key={label}
                className="do-category"
                href={collectionLink(label)}
              >
                <Image alt="" src={scene(image)} width={300} height={220} />
                <strong>{label}</strong>
              </Link>
            ))}
          </Rail>
          <Shelf
            name="Near campus"
            list={list.filter((x) => x.km <= 5).sort((a, b) => a.km - b.km)}
          />
          <Shelf
            name="Available tables"
            list={list.filter((x) => x.times.length)}
          />
          <Shelf
            name="Trending"
            list={list.filter((x) => x.v.diningRating >= 4.4)}
          />
          <Rail title="Popular cuisines">
            {cuisines.map((c) => (
              <Link
                className="chip"
                key={c}
                href={"/dineout/discover?cuisine=" + encodeURIComponent(c)}
              >
                {c}
              </Link>
            ))}
          </Rail>
          <Shelf name="New openings" list={list.filter((x) => x.v.recent)} />
          <Shelf name="Student specials" list={cheap} />
          <Shelf
            name="Biggest offers"
            list={list.filter((x) => x.discount >= 50)}
          />
          <Shelf
            name="Recently viewed"
            list={recent.flatMap((id) => all.filter((x) => x.v.slug === id))}
          />
          <Shelf
            name="Saved restaurants"
            list={all.filter((x) => saved.includes(x.v.slug))}
          />
          {!list.length && !pending && (
            <Empty title="No matching restaurants">
              <button className="cta" onClick={() => apply(createFilters())}>
                Reset preferences
              </button>
            </Empty>
          )}
        </>
      ) : (
        <>
          <div className="spread">
            <h1>
              {favorites
                ? "Saved restaurants"
                : f.collection || "Explore Mumbai"}
            </h1>
            <button className="chip" onClick={() => setMap(!map)}>
              {map ? (
                <>
                  <List size={17} />
                  List
                </>
              ) : (
                <>
                  <MapIcon size={17} />
                  Map
                </>
              )}
            </button>
          </div>
          <div className="wrap">
            <b>
              {display.length} {display.length === 1 ? "place" : "places"}
            </b>
            {f.cuisine && (
              <button className="chip" onClick={() => apply({ cuisine: "" })}>
                {f.cuisine}
                <X size={13} />
              </button>
            )}
            {f.tags.map((t) => (
              <button
                key={t}
                className="chip"
                onClick={() => apply({ tags: f.tags.filter((x) => x !== t) })}
              >
                {t}
                <X size={13} />
              </button>
            ))}
            <button
              className="action"
              onClick={() => {
                setText("");
                apply(createFilters());
              }}
            >
              Reset
            </button>
            {!favorites && (
              <Link className="chip" href="/dineout/saved">
                <Heart size={16} /> {saved.length}
              </Link>
            )}
          </div>
          {pending && !display.length ? (
            <div className="skeleton">Checking tables</div>
          ) : !display.length ? (
            <Empty
              title={favorites ? "No saved matches" : "No matching tables"}
            >
              <p>Try another area, date or time.</p>
              <Link href="/dineout" className="chip">
                Back to Dineout
              </Link>
            </Empty>
          ) : map ? (
            <VenueMap list={display} />
          ) : (
            <>
              <div className="do-grid">
                {display.slice(0, limit).map((entry) => (
                  <Card key={entry.v.slug} entry={entry} />
                ))}
              </div>
              {display.length > limit && (
                <button className="chip" onClick={() => more(limit + 12)}>
                  Show more places
                </button>
              )}
            </>
          )}
        </>
      )}
      <Comparison all={all} />
    </>
  );
}
