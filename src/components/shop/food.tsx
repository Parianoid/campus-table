import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  SlidersHorizontal,
  ArrowDownUp,
  Star,
  UsersRound,
  ShoppingBag,
  ChevronDown,
  Plus,
  X,
  Leaf,
  List,
} from "lucide-react";
import {
  dishes,
  photo,
  money,
  restaurants,
  type Restaurant,
} from "@/lib/campus";
import { products } from "@/lib/products";
import {
  allFilters,
  describe,
  discover,
  filters,
  matches,
  sorts,
  type Filters,
} from "@/lib/discovery";
import { open } from "@/lib/basket";
import { useShop } from "./store";
import { Empty, Sheet, Step } from "./ui";
import { SearchBox } from "./search";
import { RestaurantCard } from "./home";
import "./food.css";
const fields = {
  min: "Min price ₹",
  max: "Max price ₹",
  final: "Max payable ₹",
  rating: "Dish rating",
  serves: "Min servings",
  protein: "Min protein (g)",
  size: "Portion e.g. 6 pieces",
  ingredient: "Ingredient",
  exclude: "Exclude listed allergens",
  method: "Preparation",
  cuisine: "Cuisine",
};
type Key = keyof typeof fields;
const keys = Object.keys(fields) as Key[];
type Result = ReturnType<typeof describe>;
function DishCard({ entry, menu }: { entry: Result; menu: boolean }) {
  const router = useRouter();
  const { d, r, price, payable, offers } = entry;
  const { edit, pin, compare, quantity, cart, change, clock } = useShop();
  const count = quantity(d.id),
    marked = compare.includes(d.id);
  const available = open(r, clock) && d.stock > 0;
  function minus() {
    const lines = cart.lines.slice();
    const i = lines.findLastIndex((l) => l.id === d.id);
    if (lines.filter((l) => l.id === d.id).length > 1) {
      router.push("/cart");
      return;
    }
    if (lines[i].qty === 1) lines.splice(i, 1);
    else lines[i] = { ...lines[i], qty: lines[i].qty - 1 };
    change({ ...cart, lines, mode: 0 });
  }
  return (
    <article className="dish">
      <div>
        {!menu && (
          <Link className="action" href={"/restaurant/" + r.slug}>
            {r.name} ›
          </Link>
        )}
        <h3>
          <span
            className={"diet" + (d.veg ? "" : " red")}
            role="img"
            aria-label={d.veg ? "Vegetarian" : "Non-veg"}
          />{" "}
          {d.name}
        </h3>
        <div className="wrap">
          <strong>{money(price)}</strong>
          {d.offer && <s>{money(d.price)}</s>}
          <small className="good">
            <Star size={13} fill="currentColor" /> {d.rating} ({d.reviews})
          </small>
        </div>
        <p>
          {d.portion} · Serves {d.serves}
          {d.jain ? " · Jain option" : ""}
        </p>
        <p>{d.note}</p>
        <b className="net">
          {money(payable)} delivered
          {offers[0].code ? " with " + offers[0].code : ""}
        </b>
        <button
          aria-pressed={marked}
          className="compare"
          onClick={() =>
            pin(
              marked
                ? compare.filter((x) => x !== d.id)
                : [...compare.slice(-2), d.id],
            )
          }
        >
          {marked ? "✓ Comparing" : "+ Compare"}
        </button>
      </div>
      <div className="foodpic">
        <Image src={photo(d.image)} alt={d.name} width={265} height={210} />
        {count ? (
          <Step
            qty={count}
            set={(n) => (n > count ? edit({ dish: d }) : minus())}
          />
        ) : (
          <button
            className="add"
            disabled={!available}
            aria-label={"Add " + d.name}
            onClick={() => edit({ dish: d })}
          >
            {available ? (
              <>
                ADD <Plus size={15} />
              </>
            ) : d.stock ? (
              "Closed"
            ) : (
              "Sold out"
            )}
          </button>
        )}
        {available && (
          <button className="tweak" onClick={() => edit({ dish: d })}>
            Customise
          </button>
        )}
      </div>
    </article>
  );
}
function Cover({ r }: { r: Restaurant }) {
  const { clock } = useShop();
  return (
    <section className="cover">
      <Image src={photo(r.image)} alt={r.cuisine} width={480} height={300} />
      <div className="stack">
        <h1>{r.name}</h1>
        <div>
          <b className="stars">
            ★ {r.rating} ({r.reviews})
          </b>{" "}
          · {r.cuisine} · {money(r.priceForTwo)} for two
        </div>
        <p>
          {r.address} · {r.distance} km · {r.eta}
          <br />
          {open(r, clock) ? "Open" : "Closed"} · {r.open}:00 – {r.close}:00 IST
          · {r.pickup ? "Pickup available at outlet" : "Delivery only"}
        </p>
        <Link href="/offers" className="action">
          STUDENT · 15% off from ₹199 ›
        </Link>
        <div className="wrap">
          <Link
            className="chip"
            href={"/party?restaurant=" + encodeURIComponent(r.name)}
          >
            <UsersRound size={17} />
            Start a party
          </Link>
          <Link className="chip" href={"/dineout/restaurants/"+r.slug}>Dine here</Link>
          <a className="chip" href="#menu">
            <ShoppingBag size={16} />
            Add to combined order
          </a>
        </div>
      </div>
    </section>
  );
}
function Categories({
  names,
  browse,
}: {
  names: string[];
  browse: () => void;
}) {
  const [active, mark] = useState("");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) mark(e.target.id);
      },
      { rootMargin: "-140px 0px -55%" },
    );
    document
      .querySelectorAll("details.menuGroup")
      .forEach((e) => observer.observe(e));
    return () => observer.disconnect();
  }, [names]);
  return (
    <div className="stickyCats row">
      <button className="menuJump" onClick={browse}>
        <List size={16} /> Browse menu
      </button>
      <div className="rail">
        {names.map((n, i) => (
          <a
            key={n}
            className="chip"
            aria-current={active === "cat" + i ? "true" : undefined}
            href={"#cat" + i}
            onClick={() =>
              document.getElementById("cat" + i)?.setAttribute("open", "")
            }
          >
            {n}
          </a>
        ))}
      </div>
    </div>
  );
}
export function Food({ slug, q }: { slug?: string; q: string }) {
  const r = restaurants.find((r) => r.slug === slug);
  const { history, clock, compare, edit, pin } = useShop();
  const [sheet, show] = useState("");
  const [f, set] = useState<Filters>(
    () =>
      (window.history.state?.foodPath === window.location.pathname &&
        window.history.state?.foodFilters) || { ...allFilters, q },
  );
  const first = !history.orders.length;
  const results = useMemo(
    () => discover(f, first, clock, r?.name),
    [f, first, clock, r],
  );
  const names = useMemo(
    () => [...new Set(results.map((x) => x.d.kind))],
    [results],
  );
  const market =
    !r && f.q
      ? products.filter((p) =>
          matches(f.q, p.brand + " " + p.name + " " + p.category),
        )
      : [];
  const vendors = restaurants.filter((v) => results.some((x) => x.r === v));
  const selected = dishes
    .filter((d) => compare.includes(d.id))
    .map((d) => describe(d, first, clock));
  const toggle = (t: string) =>
    apply({
      tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t],
    });
  function apply(patch: Partial<Filters>) {
    const value = { ...f, ...patch };
    set(value);
    window.history.replaceState(
      {
        ...window.history.state,
        foodPath: window.location.pathname,
        foodFilters: value,
      },
      "",
    );
  }
  const chips = filters.map((t) => (
    <button
      key={t}
      className="chip"
      aria-pressed={f.tags.includes(t)}
      onClick={() => toggle(t)}
    >
      {t === "Vegetarian" && <Leaf size={15} />}
      {t}
      {f.tags.includes(t) && <X size={13} />}
    </button>
  ));
  const reset = () => {
    apply({ ...allFilters });
    show("");
  };
  const groups = r && !f.sort ? names : ["Matches"];
  return (
    <div className="shop browse">
      {r ? (
        <Cover r={r} />
      ) : (
        <div className="spread">
          <h1>Food near campus</h1>
          <Link href="/offers" className="action">
            Deals ›
          </Link>
        </div>
      )}
      <section id="menu">
        <SearchBox menu={!!r} text={f.q} set={(q) => apply({ q })} />
        <div className="rail filters">
          <button className="chip" onClick={() => show("Filters")}>
            <SlidersHorizontal size={16} />
            Filters
          </button>
          <button className="chip" onClick={() => show("Sort by")}>
            <ArrowDownUp size={16} />
            {sorts[f.sort]}
          </button>
          {chips}
        </div>
        <div className="wrap">
          {keys
            .filter((k) => f[k])
            .map((k) => (
              <button
                className="chip"
                key={k}
                onClick={() => apply({ [k]: "" })}
              >
                {fields[k]} · {f[k]} <X size={14} />
              </button>
            ))}
          <p>
            {results.length} dishes · {vendors.length}{" "}
            {r ? "menu" : "restaurants"}
          </p>
          <button className="action" onClick={reset}>
            Reset
          </button>
        </div>
      </section>
      {!!market.length && (
        <section>
          <h2>Instamart</h2>
          <div className="rail meals">
            {market.map((p) => (
              <Link className="tile" key={p.id} href={"/market/" + p.id}>
                <Image src={p.image} width={180} height={140} alt="" />
                {p.brand} {p.name} · {money(p.price)}
              </Link>
            ))}
          </div>
        </section>
      )}
      {!r && !!vendors.length && (
        <div className="rail restaurants">
          {vendors.map((v) => (
            <RestaurantCard key={v.slug} r={v} />
          ))}
        </div>
      )}
      {!!selected.length && (
        <div className="spread deal">
          <button onClick={() => show("Compare dishes")}>
            Compare {selected.length} of 3 dishes →
          </button>
          <button aria-label="Clear comparison" onClick={() => pin([])}>
            <X size={18} />
          </button>
        </div>
      )}
      {!results.length && !market.length && (
        <Empty title="No matching dishes">
          <p>Try fewer filters or a different ingredient.</p>
          <button className="chip" onClick={reset}>
            Clear all
          </button>
        </Empty>
      )}
      {r && !f.sort && !!names.length && (
        <Categories names={names} browse={() => show("Browse menu")} />
      )}
      {!!results.length &&
        groups.map((name, i) => (
          <details open className="menuGroup" key={name} id={"cat" + i}>
            <summary className="spread">
              <h2>{name === "Matches" ? "Dishes" : name}</h2>
              <ChevronDown />
            </summary>
            <div className="dishGrid">
              {results
                .filter((x) => name === "Matches" || x.d.kind === name)
                .map((entry) => (
                  <DishCard key={entry.d.id} entry={entry} menu={!!r} />
                ))}
            </div>
          </details>
        ))}
      {sheet && (
        <Sheet title={sheet} close={() => show("")}>
          {sheet === "Filters" ? (
            <>
              <div className="wrap">{chips}</div>
              <div className="fieldGrid">
                {keys.map((k, i) => (
                  <label key={k}>
                    {fields[k]}
                    <input
                      type={i < 6 ? "number" : "text"}
                      min={0}
                      value={f[k]}
                      onChange={(e) => apply({ [k]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <p>
                Protein only appears when supplied. Allergen lists may be
                incomplete. Shared kitchens can have cross-contact.
              </p>
              <div className="sheetFoot spread">
                <button onClick={reset}>Reset</button>
                <button className="cta" onClick={() => show("")}>
                  Show {results.length} dishes
                </button>
              </div>
            </>
          ) : sheet === "Sort by" ? (
            sorts.map((s, sort) => (
              <button
                className="choice"
                key={s}
                aria-pressed={sort === f.sort}
                onClick={() => {
                  apply({ sort });
                  show("");
                }}
              >
                {s}
              </button>
            ))
          ) : sheet === "Browse menu" ? (
            names.map((n, i) => (
              <a
                className="choice"
                key={n}
                href={"#cat" + i}
                onClick={() => {
                  document.getElementById("cat" + i)?.setAttribute("open", "");
                  show("");
                }}
              >
                {n}
              </a>
            ))
          ) : (
            selected.map(({ d, price, payable, cost, unit }) => (
              <div className="panel stack" key={d.id}>
                <h3>
                  {d.name} · {d.vendor}
                </h3>
                <p>
                  {d.portion} · {d.rating} ★ ({d.reviews})
                </p>
                <b>
                  {money(price)} item · {money(payable)} delivered
                </b>
                <p>
                  {money(Math.round(cost))} per{" "}
                  {unit === "pieces" ? "piece" : unit} delivered
                </p>
                <button
                  className="cta"
                  onClick={() => {
                    show("");
                    edit({ dish: d });
                  }}
                >
                  Customise
                </button>
              </div>
            ))
          )}
        </Sheet>
      )}
    </div>
  );
}
