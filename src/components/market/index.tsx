"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Minus,
  Plus,
  Search,
  X,
  ZoomIn,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/campus";
import { ist } from "@/lib/coupons";
import { matches } from "@/lib/discovery";
import { type Product, products } from "@/lib/products";
import css from "./market.module.css";

type Actions = {
  add: (id: string, delta: number) => void;
  quantity: (id: string) => number;
};
type Props = Actions & { id?: string; recent?: string[] };

const ids = (...ids: string[]) =>
  ids.flatMap((id) => products.filter((p) => p.id === id));
const categories = [...new Set(products.map((p) => p.category))];
const covers = ids(
  "tea",
  "maggi",
  "soda",
  "chocolate",
  "lassi",
  "apple",
  "bread",
);
const breakfast = ids(
  "milk",
  "banana",
  "butter",
  "bread",
  "coffee",
  "curd",
  "apple",
);
const study = ids(
  "maggi",
  "soda",
  "cookies",
  "chocolate",
  "apple",
  "chips",
  "lassi",
);
const drinks = ids("coke", "chips", "thums", "water", "soda", "star");
const teatime = ids(
  "tea",
  "buttercookies",
  "coffee",
  "milk",
  "cookies",
  "bread",
);
const sweets = ids("star", "chocolate", "cookies", "lassi", "buttercookies");
const pairings = [breakfast, teatime, drinks, study, sweets];

function occasion(now: number): [string, Product[]] {
  const date = ist(now);
  const month = date.getUTCMonth() + 1;
  const day = month * 100 + date.getUTCDate();
  const hour = date.getUTCHours();
  if (day === 521) return ["International Tea Day", teatime];
  if (day >= 1020 && day <= 1115) return ["Diwali treats to share", sweets];
  if (day >= 1220) return ["Year-end party picks", drinks];
  if (hour >= 22 || hour < 5) return ["Midnight cravings", study];
  if (hour < 11) return ["Breakfast essentials", breakfast];
  if (month >= 4 && month <= 6) return ["Summer coolers", drinks];
  if (hour < 17) return ["Study snacks", study];
  return ["Tea & coffee break", teatime];
}

function Counter({
  product,
  add,
  quantity,
  multiple = 1,
}: Actions & { product: Product; multiple?: number }) {
  const qty = quantity(product.id);
  const maxed = qty + multiple > product.stock;
  const label = multiple === 1 ? product.name : multiple + " × " + product.name;
  return (
    <div className={css.counter}>
      {qty && multiple === 1 ? (
        <>
          <button
            aria-label={"Remove one " + label}
            onClick={() => add(product.id, -1)}
          >
            <Minus size={15} />
          </button>
          <b key={qty} aria-live="polite">
            {qty}
          </b>
          <button
            aria-label={"Add one " + label}
            disabled={maxed}
            onClick={() => add(product.id, 1)}
          >
            <Plus size={15} />
          </button>
        </>
      ) : (
        <button
          disabled={maxed}
          aria-label={"Add " + label}
          onClick={() => add(product.id, multiple)}
        >
          {maxed ? "Limit reached" : multiple === 1 ? "Add" : "Add pair"}{" "}
          {!maxed && <Plus size={15} />}
        </button>
      )}
    </div>
  );
}

function cost(product: Product, multiple = 1) {
  return (
    <span className={css.cost}>
      <strong>{money(multiple * product.price)}</strong>
      {product.mrp > product.price && (
        <del>{money(multiple * product.mrp)}</del>
      )}
    </span>
  );
}

function Shelf({
  title,
  items,
  grid,
  multiple = 1,
  ...actions
}: Actions & {
  title: string;
  items: Product[];
  grid?: boolean;
  multiple?: number;
}) {
  const rail = useRef<HTMLDivElement>(null);
  if (!items.length) return null;
  const slide = (direction: number) => {
    const el = rail.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8 });
  };
  return (
    <section className={css.shelf} aria-label={title}>
      <div className={css.heading}>
        <h2>{title}</h2>
        {!grid && items.length > 5 && (
          <div className={css.arrows}>
            <button
              aria-label={"Previous in " + title}
              onClick={() => slide(-1)}
            >
              <ArrowLeft size={17} />
            </button>
            <button aria-label={"Next in " + title} onClick={() => slide(1)}>
              <ArrowRight size={17} />
            </button>
          </div>
        )}
      </div>
      <div ref={rail} className={grid ? css.grid : css.rail}>
        {items.map((p) => (
          <article key={p.id} className={css.tile}>
            <Link href={"/market/" + p.id} prefetch={false}>
              <span className={css.photo}>
                <Image
                  src={p.image}
                  alt=""
                  width={215}
                  height={188}
                  sizes="(max-width: 550px) 145px, 210px"
                />
                {p.price < p.mrp && (
                  <b>{Math.floor((100 * (p.mrp - p.price)) / p.mrp)}% off</b>
                )}
              </span>
              <span className={css.meta}>
                {multiple > 1 && multiple + " × "}
                {p.pack}
              </span>
              <strong>
                {p.brand === p.name || p.name.startsWith(p.brand)
                  ? ""
                  : p.brand + " "}
                {p.name}
              </strong>
            </Link>
            <div className={css.tileEnd}>
              {cost(p, multiple)}
              <Counter product={p} {...actions} multiple={multiple} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Gallery({ product }: { product: Product }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  const label = (i: number) =>
    i === 0
      ? product.name
      : product.labels?.[i - 1]
        ? product.name + " " + product.labels[i - 1]
        : product.name + " serving suggestion";
  return (
    <div className={css.gallery}>
      <div
        ref={track}
        className={css.track}
        onScroll={(e) => {
          const t = e.currentTarget;
          setActive(
            Math.max(
              0,
              Math.min(
                product.gallery.length - 1,
                Math.round(t.scrollLeft / t.clientWidth),
              ),
            ),
          );
        }}
      >
        {product.gallery.map((url, i) => (
          <button
            key={url}
            aria-label={"Zoom " + label(i)}
            onClick={() => {
              setActive(i);
              setZoom(false);
              modal.current?.showModal();
            }}
          >
            <Image
              src={url}
              alt={label(i)}
              width={610}
              height={520}
              sizes="(max-width: 700px) 92vw, 510px"
              loading={i === 0 ? "eager" : "lazy"}
            />
            <ZoomIn size={23} />
          </button>
        ))}
      </div>
      {product.gallery.length > 1 && (
        <div className={css.thumbs}>
          {product.gallery.map((url, i) => (
            <button
              key={url}
              aria-label={"Show " + label(i)}
              aria-pressed={active === i}
              onClick={() =>
                track.current?.scrollTo({ left: track.current.clientWidth * i })
              }
            >
              <Image src={url} loading="eager" width={62} height={62} alt="" />
            </button>
          ))}
        </div>
      )}
      <dialog ref={modal} className={css.zoom} aria-label={label(active)}>
        <button
          aria-label="Close enlarged photo"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        <div>
          <button
            aria-label="Toggle magnification"
            aria-pressed={zoom}
            onClick={() => setZoom(!zoom)}
          >
            <Image
              src={product.gallery[active]}
              alt={label(active)}
              width={1100}
              height={1100}
              unoptimized
            />
          </button>
        </div>
      </dialog>
    </div>
  );
}

function Details({ product: p, ...actions }: Actions & { product: Product }) {
  const variants = products.filter(
    (v) => v.name === p.name && v.brand === p.brand,
  );
  const unit = p.pack.endsWith("ml") ? "ml" : "g";
  const per100 = Math.round((p.price * 100) / parseFloat(p.pack));
  const similar = products.filter(
    (v) => v.category === p.category && v.id !== p.id,
  );
  const together = (pairings.find((row) => row.includes(p)) ?? study).filter(
    (v) => v.id !== p.id && v.category !== p.category,
  );
  return (
    <>
      <Link className={css.back} href="/market">
        <ArrowLeft size={16} /> Instamart
      </Link>
      <article className={css.detail}>
        <Gallery product={p} />
        <div className={css.info}>
          <span className={css.eta}>
            <Clock3 size={15} /> 15–25 min estimate
          </span>
          <p>{p.brand}</p>
          <h1>{p.name}</h1>
          <p>{p.description}</p>
          <div className={css.variants}>
            {variants.map((v) => (
              <Link
                key={v.id}
                href={"/market/" + v.id}
                aria-current={v.id === p.id ? "page" : undefined}
              >
                {v.pack}
              </Link>
            ))}
          </div>
          <div className={css.buy}>
            <div>
              {cost(p)}
              <small>
                {money(per100)} per 100 {unit} · {p.stock} in stock
              </small>
            </div>
            <Counter product={p} {...actions} />
          </div>
          <p>
            MRP {money(p.mrp)} including tax
            {p.mrp > p.price ? " · Save " + money(p.mrp - p.price) : ""}
          </p>
          <dl>
            <dt>Key ingredients</dt>
            <dd>{p.ingredients}</dd>
            <dt>Listed allergens</dt>
            <dd>{p.allergens}</dd>
            <dt>Storage</dt>
            <dd>{p.storage} Check the pack for the use-by date.</dd>
          </dl>
          <h2>Nutrition</h2>
          {p.labelNote && (
            <p>
              {p.labelNote}{" "}
              {p.labelSource && (
                <a
                  className={css.source}
                  href={p.labelSource}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Manufacturer information <ArrowRight size={14} />
                </a>
              )}
            </p>
          )}
          {p.nutrition ? (
            <>
              <p>Per {p.nutrition[0]}</p>
              <div className={css.nutrients}>
                {["Energy", "Carbs", "Sugar", "Fat", "Protein"].map(
                  (label, i) => (
                    <div key={label}>
                      <span>{label}</span>
                      <b>
                        {p.nutrition![i + 1]} {i ? "g" : "kcal"}
                      </b>
                    </div>
                  ),
                )}
              </div>
            </>
          ) : (
            <p>
              We couldn’t verify a full nutrition panel for this pack. Check the
              label before ordering.
            </p>
          )}
          {p.source && (
            <a
              href={p.source}
              className={css.source}
              target="_blank"
              rel="noopener noreferrer"
            >
              {p.labels
                ? "View the photographed pack"
                : p.category === "Fruit"
                  ? "FDA fruit table"
                  : "Manufacturer details"}{" "}
              <ArrowRight size={14} />
            </a>
          )}
          <p className={css.notice}>
            Recipes and packaging can change. Check the full label for allergens
            and preparation instructions.
          </p>
        </div>
      </article>
      <Shelf title="Frequently bought together" items={together} {...actions} />
      <Shelf title="Similar products" items={similar} {...actions} />
    </>
  );
}

function Store({ recent = [], ...actions }: Props) {
  const [category, select] = useState("");
  const [query, search] = useState("");
  const [now, tick] = useState(0);
  useEffect(() => {
    const update = () => tick(Date.now());
    const t = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 60000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(timer);
    };
  }, []);
  const [title, featured] = occasion(now);
  const previous = ids(...new Set(recent));
  const results = products.filter(
    (p) =>
      (!category || p.category === category) &&
      matches(
        query,
        [p.name, p.brand, p.category, p.ingredients, p.pack, p.id].join(" "),
      ),
  );
  const reset = () => {
    select("");
    search("");
  };
  return (
    <>
      <div className={css.intro}>
        <div>
          <h1>Instamart</h1>
          <span className={css.eta}>
            <Clock3 size={15} /> 15–25 min estimate
          </span>
        </div>
        <label className={css.search}>
          <Search size={19} />
          <input
            type="search"
            aria-label="Search groceries"
            value={query}
            placeholder="Search for milk, chips, coffee…"
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      {!category && !query && (
        <Link href="#picks" className={css.hero}>
          <div>
            <span>
              {now && ist(now).getUTCFullYear() <= 2027
                ? "Save 10% with PANTRY"
                : "Picked for campus"}
            </span>
            <h2>{title}</h2>
            <p>
              {now && ist(now).getUTCFullYear() <= 2027
                ? "Up to ₹80 off groceries from ₹250"
                : "Stock up between lectures"}
            </p>
            <b>
              Shop now <ArrowRight size={16} />
            </b>
          </div>
          <div className={css.visual} aria-hidden="true">
            {ids("soda", "maggi", "lassi").map((p) => (
              <Image
                key={p.id}
                src={p.image}
                alt=""
                width={245}
                height={265}
                loading="eager"
              />
            ))}
          </div>
        </Link>
      )}
      <div className={css.categories}>
        {categories.map((c, i) => (
          <button
            key={c}
            onClick={() => select(c === category ? "" : c)}
            aria-pressed={c === category}
          >
            <span>
              <Image src={covers[i].image} alt="" width={116} height={96} />
            </span>
            {c}
          </button>
        ))}
      </div>
      {category || query ? (
        <section>
          <button className={css.reset} onClick={reset}>
            Clear filters <X size={14} />
          </button>
          {results.length ? (
            <Shelf
              grid
              title={
                (category || "Search results") + " (" + results.length + ")"
              }
              items={results}
              {...actions}
            />
          ) : (
            <p className={css.empty}>
              No groceries match. Try another word or clear the category.
            </p>
          )}
        </section>
      ) : (
        <>
          <div id="picks">
            <Shelf title="Picked for you" items={featured} {...actions} />
          </div>
          <Shelf title="Buy again" items={previous} {...actions} />
          <Shelf
            title="Deals of the day"
            items={products
              .filter((p) => p.price < p.mrp)
              .sort((a, b) => b.mrp - b.price - (a.mrp - a.price))}
            {...actions}
          />
          <Shelf
            title="Two-pack combos"
            multiple={2}
            items={ids("milk", "chips", "maggi", "lassi", "star", "water")}
            {...actions}
          />
          <Link href="/market/lassi" className={css.promo}>
            <Image
              src="/catalogue/market/lassi.webp"
              alt=""
              width={74}
              height={95}
            />
            <span>
              <small>Sponsored placement · demo</small>
              <strong>Amul mango protein lassi</strong>
              <span>250 ml for {money(ids("lassi")[0].price)}</span>
            </span>
            <ArrowRight />
          </Link>
          {(
            [
              ["Breakfast essentials", breakfast],
              ["Tea & coffee break", teatime],
              ["Chocolates & treats", sweets],
              ["Study snacks", study],
              ["Party essentials", drinks],
            ] as [string, Product[]][]
          ).map(
            ([heading, row]) =>
              row !== featured && (
                <Shelf key={heading} title={heading} items={row} {...actions} />
              ),
          )}
          <Shelf grid title="All groceries" items={products} {...actions} />
        </>
      )}
    </>
  );
}

export function Market({ id, ...props }: Props) {
  const product = products.find((item) => item.id === id);
  return (
    <div className={css.market}>
      {product ? (
        <Details key={product.id} product={product} {...props} />
      ) : (
        <Store {...props} />
      )}
    </div>
  );
}
