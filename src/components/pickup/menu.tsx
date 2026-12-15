import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  Clock3,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Ticket,
} from "lucide-react";
import { money } from "@/lib/campus";
import {
  balance,
  canteens,
  catalogue,
  findDish,
  photo,
  quote,
  serves,
  special,
  times,
  type Dish,
  type Line,
} from "@/lib/pickup";
import { usePickup, date, hour, label, packing, Sheet, Slots } from "./shared";

type Draft = { lines: Line[]; canteen: number; name: string };
const storage = "campus-pickup-basket-v1";
function restore(): Draft {
  try {
    const draft = JSON.parse(localStorage.getItem(storage) || "null");
    if (
      draft &&
      canteens[draft.canteen] &&
      typeof draft.name === "string" &&
      Array.isArray(draft.lines) &&
      draft.lines.every((line: Line) => line && catalogue.some((item) => item.id === line.item))
    )
      return draft;
  } catch {
    /* Private browsers may restrict local storage. */
  }
  return { lines: [], name: "", canteen: 0 };
}

function Quantity({
  value,
  set,
  min,
  title,
}: {
  value: number;
  set: (count: number) => void;
  min: number;
  title: string;
}) {
  return (
    <div className="pk-step">
      <button aria-label={"Decrease " + title} disabled={value <= min} onClick={() => set(value - 1)}>
        <Minus size={16} />
      </button>
      <strong key={value}>{value}</strong>
      <button aria-label={"Increase " + title} disabled={value >= 10} onClick={() => set(value + 1)}>
        <Plus size={16} />
      </button>
    </div>
  );
}

function Customize({
  item,
  line,
  close,
  save,
}: {
  item: Dish;
  line?: Line;
  close: () => void;
  save: (line: Line) => void;
}) {
  const [current, set] = useState<Line>(
    line ?? { item: item.id, count: 1, prep: item.choices[0], option: item.options[0] || "", note: "" },
  );
  return (
    <Sheet name={item.name} close={close}>
      <Image src={photo(item)} alt="" width={520} height={180} loading="eager" className="pk-cover" />
      <p>{item.detail}</p>
      {!!item.parts && (
        <div>
          {item.parts.map((part, i) => (
            <div className="pk-row" key={i}>
              {findDish(part).name}
              <b>{money(findDish(part).price)}</b>
            </div>
          ))}
          <p className="pk-green">
            Save {money(item.parts.reduce((n, p) => n + findDish(p).price, 0) - item.price)} with this combo
          </p>
        </div>
      )}
      <h3>Preparation</h3>
      <div className="pk-wrap">
        {item.choices.map((prep) => (
          <button key={prep} aria-pressed={prep === current.prep} onClick={() => set({ ...current, prep })}>
            {prep}
          </button>
        ))}
      </div>
      {item.choices.includes("Jain") && (
        <small>
          Jain requests exclude root vegetables. Our kitchen shares equipment. Confirm dietary or allergy
          needs at the counter.
        </small>
      )}
      {!!item.options.length && (
        <>
          <h3>Choose one</h3>
          <div className="pk-wrap">
            {item.options.map((option) => (
              <button
                key={option}
                aria-pressed={option === current.option}
                onClick={() => set({ ...current, option })}
              >
                {option}
              </button>
            ))}
          </div>
        </>
      )}
      <label>
        Kitchen note{" "}
        <input
          maxLength={100}
          placeholder="Optional packing or cooking request"
          value={current.note}
          onChange={(e) => set({ ...current, note: e.target.value })}
        />
      </label>
      <div className="pk-row">
        <Quantity
          min={1}
          title={item.name}
          value={current.count}
          set={(count) => set({ ...current, count })}
        />
        <button className="pk-primary" onClick={() => save(current)}>
          {line ? "Update" : "Add"} · {money(item.price * current.count)}
        </button>
      </div>
    </Sheet>
  );
}

export function Menu() {
  const { data, send, busy } = usePickup();
  const [{ lines, canteen, name }, set] = useState(restore);
  const [place, setPlace] = useState<number>();
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState<{ item: Dish; index?: number }>();
  const [slot, setSlot] = useState(0);
  const [benefit, setBenefit] = useState("");
  const [payment, setPayment] = useState("UPI");
  const cart = useRef<HTMLElement>(null);
  const [reviewing, setReviewing] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setReviewing(entry.isIntersecting), {
      rootMargin: "0px 0px -120px 0px",
    });
    if (cart.current) observer.observe(cart.current);
    return () => observer.disconnect();
  }, []);
  const pickup = canteens[canteen];
  const options = times(data.now, canteen, lines, data.loads);
  const selected = slot || options[0] || 0;
  const valid = options.includes(selected);
  const credits = balance(data.tickets, data.pass, data.now);
  const pass =
    data.pass &&
    credits.available &&
    selected < data.pass.expires &&
    lines.some((l) => l.item === data.pass?.tier)
      ? data.pass
      : null;
  const { subtotal, saved, total } = quote(lines, benefit, pass?.tier);
  const menu = catalogue.filter((item) => serves(canteen, item));
  const categories = ["", ...new Set(menu.map((item) => item.category))];
  const results = menu.filter(
    (item) =>
      (!filter || item.category === filter) &&
      [item.name, item.detail, ...item.choices].join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  );
  useEffect(() => {
    try {
      localStorage.setItem(storage, JSON.stringify({ lines, canteen, name }));
    } catch {
      /* Keep this tab functional. */
    }
  }, [lines, canteen, name]);

  const change = (next: Line[]) => {
    set({ lines: next, canteen, name });
    setBenefit("");
  };
  const book = async () => {
    if (
      await send({ kind: "book", name, canteen, slot: selected, lines, benefit, payment }, "Pickup confirmed")
    ) {
      change([]);
      setSlot(0);
      window.scrollTo(0, 0);
    }
  };
  return (
    <div className="pk-layout">
      <div className="pk-menu">
        <header className="pk-header">
          <button className="pk-place" onClick={() => setPlace(canteen)}>
            <MapPin size={16} />
            {pickup.campus} · Mumbai
            <ChevronDown size={16} />
          </button>
          <h1>{pickup.name}</h1>
          <p>
            <Clock3 size={16} /> {pickup.open}:00 – {pickup.close}:00 IST · Vegetarian
          </p>
        </header>
        <Link href="/passes" className="pk-promo">
          <div>
            <span>
              <Ticket size={18} /> Meal pass
            </span>
            <h2>{data.pass && credits.available ? credits.available + " meals left" : "Lunch for less"}</h2>
            <p>
              {data.pass && credits.available ? "View your credits" : "15 thalis from ₹64 each"}{" "}
              <ArrowRight size={16} />
            </p>
          </div>
          <Image src="/pickup/small.webp" alt="" width={300} height={180} priority />
        </Link>
        <label className="pk-search">
          <Search size={19} />
          <input
            type="search"
            aria-label="Search canteen"
            placeholder="Search the canteen menu"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="pk-scroll" aria-label="Menu categories">
          {categories.map((c) => (
            <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>
              {c || "All dishes"}
            </button>
          ))}
        </div>
        {!results.length && (
          <div className="pk-empty">
            No matching dishes.
            <button
              onClick={() => {
                setFilter("");
                setSearch("");
              }}
            >
              Clear search and filters
            </button>
          </div>
        )}
        {categories.slice(1).map((category) => {
          const items = results.filter((item) => item.category === category);
          return items.length ? (
            <section className="pk-section" key={category}>
              <h2>
                {category} <small>{items.length}</small>
              </h2>
              {category === "Thalis" && (
                <p>Today’s sabzi is {special(data.now)}. The selection changes daily.</p>
              )}
              {items.map((item) => {
                const added = lines.filter((l) => l.item === item.id).reduce((n, l) => n + l.count, 0);
                return (
                  <article key={item.id} className="pk-item">
                    <div>
                      <h3>{item.name}</h3>
                      <b>{money(item.price)}</b>
                      <p>{item.detail}</p>
                      <small>
                        {item.choices.includes("Jain") && <span className="pk-green">Jain option · </span>}
                        {item.minutes +
                          (item.parts ? Math.max(...item.parts.map((p) => findDish(p).minutes)) : 0)}{" "}
                        min prep
                      </small>
                    </div>
                    <div className="pk-photo">
                      <Image src={photo(item)} width={210} height={170} alt="" />
                      <button
                        disabled={busy || lines.length >= 20}
                        aria-label={"Add " + item.name}
                        onClick={() => setEdit({ item })}
                      >
                        {added ? added + " added" : "Add"} <Plus size={14} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          ) : null;
        })}
      </div>
      <aside aria-label="Pickup basket" className="pk-cart" ref={cart}>
        <h2>
          <ShoppingBag size={22} /> Your pickup
        </h2>
        {!lines.length ? (
          <div className="pk-empty">
            <CalendarClock size={36} />
            <h3>Plan your break</h3>
            <p>Add food and choose a pickup time today or tomorrow. We’ll keep your ticket here.</p>
          </div>
        ) : (
          <>
            <small>
              {pickup.campus} · {pickup.name}
            </small>
            {lines.map((line, i) => (
              <div className="pk-cartline" key={i}>
                <div className="pk-row">
                  <b>{label(line)}</b>
                  <b>{money(line.count * findDish(line.item).price)}</b>
                </div>
                <small>{packing(line)}</small>
                <div className="pk-row">
                  <button disabled={busy} onClick={() => setEdit({ item: findDish(line.item), index: i })}>
                    Edit
                  </button>
                  <Quantity
                    title={findDish(line.item).name}
                    value={line.count}
                    min={0}
                    set={(count) => {
                      if (!busy)
                        change(lines.map((l, j) => (i === j ? { ...l, count } : l)).filter((l) => l.count));
                    }}
                  />
                </div>
              </div>
            ))}
            <h3>Pickup time · IST</h3>
            <Slots times={options} now={data.now} value={selected} select={setSlot} />
            {!!selected && !valid && (
              <p role="alert">Choose another time. The selected slot is unavailable.</p>
            )}
            {lines.some((l) => findDish(l.item).category === "Thalis") && valid && (
              <small>
                {date(selected)} sabzi · {special(selected)}
              </small>
            )}
            <label>
              Pickup name
              <input
                placeholder="First name"
                maxLength={32}
                value={name}
                onChange={(e) => set({ lines, canteen, name: e.target.value })}
              />
            </label>
            <h3>Apply one saving</h3>
            {pass && (
              <button
                aria-pressed={benefit === "Pass"}
                onClick={() => setBenefit(benefit === "Pass" ? "" : "Pass")}
              >
                Use 1 {findDish(pass.tier).name} credit
              </button>
            )}
            <button
              aria-pressed={benefit === "CAMPUS10"}
              disabled={subtotal < 15000}
              onClick={() => setBenefit(benefit === "CAMPUS10" ? "" : "CAMPUS10")}
            >
              CAMPUS10 · 10% off ₹150+, up to ₹30
            </button>
            {benefit && !saved && <button onClick={() => setBenefit("")}>Remove unavailable saving</button>}
            <h3>Simulated payment</h3>
            <div className="pk-wrap">
              {["UPI", "Card"].map((method) => (
                <button key={method} aria-pressed={payment === method} onClick={() => setPayment(method)}>
                  {method}
                </button>
              ))}
            </div>
            <div className="pk-row">
              Items <b>{money(subtotal)}</b>
            </div>
            {saved > 0 && (
              <div className="pk-row pk-green">
                {benefit === "Pass" ? "1 credit held on booking" : benefit} <b>−{money(saved)}</b>
              </div>
            )}
            <small>
              Cancel or reschedule before acceptance and before your slot. Tickets expire 30 min after your
              slot.
            </small>
            <button
              className="pk-primary"
              disabled={busy || !name.trim() || !valid || (!!benefit && !saved)}
              onClick={book}
            >
              Confirm pickup · {money(total)}
            </button>
          </>
        )}
      </aside>
      {!!lines.length && !reviewing && (
        <button
          className="pk-primary pk-dock"
          onClick={() => cart.current?.scrollIntoView({ block: "start" })}
        >
          <ShoppingBag size={18} /> Review pickup · {money(total)} {valid && " · " + hour(selected)}
        </button>
      )}
      {edit && (
        <Customize
          item={edit.item}
          line={edit.index === undefined ? undefined : lines[edit.index]}
          close={() => setEdit(undefined)}
          save={(line) => {
            change(
              edit.index === undefined
                ? [...lines, line]
                : lines.map((l, i) => (i === edit.index ? line : l)),
            );
            setEdit(undefined);
          }}
        />
      )}
      {place !== undefined && (
        <Sheet name="Choose a campus" close={() => setPlace(undefined)}>
          <div className="pk-wrap">
            {[...new Set(canteens.map((c) => c.campus))].map((c) => (
              <button
                key={c}
                aria-pressed={canteens[place].campus === c}
                onClick={() => setPlace(canteens.findIndex((p) => p.campus === c))}
              >
                {c}
              </button>
            ))}
          </div>
          <h3>Choose a canteen</h3>
          {canteens.map(
            (c, i) =>
              c.campus === canteens[place].campus && (
                <button key={i} aria-pressed={place === i} onClick={() => setPlace(i)}>
                  {c.name} · {c.open}:00 – {c.close}:00
                </button>
              ),
          )}
          {lines.some((l) => !serves(place, findDish(l.item))) && (
            <p>Some items aren’t available here. Remove them before changing canteens.</p>
          )}
          <button
            className="pk-primary"
            disabled={lines.some((l) => !serves(place, findDish(l.item)))}
            onClick={() => {
              set({ lines, name, canteen: place });
              setPlace(undefined);
              setFilter("");
              setSlot(0);
              setBenefit("");
            }}
          >
            Show menu
          </button>
        </Sheet>
      )}
    </div>
  );
}
