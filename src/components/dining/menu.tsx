import { useState } from "react";
import Image from "next/image";
import { Search, Plus } from "lucide-react";
import { type Dish, money, photo } from "@/lib/campus";
import { options, line, extras } from "@/lib/options";
import { type Meal } from "@/lib/dining";
import { Sheet, Step } from "../shop/ui";
import css from "./dining.module.css";

function Prepare({
  d,
  names,
  me,
  close,
  save,
}: {
  d: Dish;
  names: string[];
  me: string;
  close: () => void;
  save: (item: Meal) => void;
}) {
  const [l, set] = useState(() => line(d.id, 1, d));
  const [who, share] = useState([me]);
  return (
    <Sheet title={d.name} close={close}>
      <p>
        {d.note} · Serves {d.serves} · {d.portion}
      </p>
      <small>
        Listed allergens · {d.allergens.join(", ") || "Unspecified"}. Ask staff
        about cross-contact.
      </small>
      {options(d).map((o, i) => (
        <fieldset key={o.label}>
          <legend>{o.label}</legend>
          <div className="wrap">
            {Object.entries(o.options).map(([pick, price]) => (
              <button
                key={pick}
                className="chip"
                aria-pressed={pick === l.picks[i]}
                onClick={() =>
                  set({
                    ...l,
                    picks: l.picks.map((p, j) => (i === j ? pick : p)),
                  })
                }
              >
                {pick} {price ? "+" + money(price) : ""}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      {names.length > 1 && (
        <fieldset>
          <legend>Who’s sharing?</legend>
          <div className="wrap">
            {names.map((n) => (
              <button
                className="chip"
                key={n}
                aria-pressed={who.includes(n)}
                onClick={() =>
                  share(
                    who.includes(n) ? who.filter((x) => x !== n) : [...who, n],
                  )
                }
              >
                {n}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <label>
        Dietary or kitchen request
        <input
          maxLength={150}
          value={l.note}
          onChange={(e) => set({ ...l, note: e.target.value })}
        />
      </label>
      <div className="spread sheetFoot">
        <Step
          qty={l.qty}
          max={Math.min(30, d.stock)}
          set={(qty) => qty && set({ ...l, qty })}
        />
        <button
          className="cta"
          disabled={!who.length}
          onClick={() =>
            save({
              id: l.id,
              picks: l.picks,
              note: l.note,
              qty: l.qty,
              owners: who,
            })
          }
        >
          Add · {money((d.price + extras(d, l.picks)) * l.qty)}
        </button>
      </div>
    </Sheet>
  );
}
export function Menu({
  menu,
  names,
  me,
  add,
}: {
  menu: Dish[];
  names: string[];
  me: string;
  add: (item: Meal) => void;
}) {
  const [q, query] = useState(""),
    [filter, change] = useState("All"),
    [dish, edit] = useState<Dish>();
  const items = menu.filter(
    (d) =>
      (d.name + " " + d.kind + " " + d.ingredients.join(" "))
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (filter === "All" ||
        (filter === "Veg" && d.veg) ||
        (filter === "Jain" && d.jain) ||
        (filter === "Vegan" && d.vegan) ||
        (filter === "Shareable" && d.serves > 1)),
  );
  const groups = [...new Set(items.map((d) => d.kind))];
  const top = menu.slice().sort((a, b) => b.reviews - a.reviews)[0];
  return (
    <section className="stack">
      <label>
        <span>
          <Search size={16} /> Find a dish
        </span>
        <input
          type="search"
          value={q}
          onChange={(e) => query(e.target.value)}
          placeholder="Name, category or ingredient"
        />
      </label>
      <div className="wrap">
        {["All", "Veg", "Jain", "Vegan", "Shareable"].map((v) => (
          <button
            key={v}
            className="chip"
            aria-pressed={v === filter}
            onClick={() => change(v)}
          >
            {v}
          </button>
        ))}
      </div>
      {!items.length && (
        <p>Nothing matching your choices. Try a different category.</p>
      )}
      <nav className={css.categories}>
        {groups.map((n, i) => (
          <a href={"#dishes-" + i} key={n}>
            {n}
          </a>
        ))}
      </nav>
      {groups.map((n, i) => (
        <section key={n} id={"dishes-" + i}>
          <h2>{n}</h2>
          {items
            .filter((d) => d.kind === n)
            .map((d) => (
              <article key={d.id} className={css.dish}>
                <div>
                  <small className={d.veg ? "good" : ""}>
                    {d.veg ? "Vegetarian" : "Non-veg"}
                    {d.jain ? " · Jain available" : ""}
                    {d === top
                      ? " · Bestseller"
                      : d === menu[0]
                        ? " · Signature"
                        : Number(d.rating) >= 4.5
                          ? " · Chef’s pick"
                          : ""}
                  </small>
                  <h3>{d.name}</h3>
                  <strong>{money(d.price)}</strong>
                  <p>{d.note}</p>
                  <small>
                    {d.portion} · Serves {d.serves}
                  </small>
                </div>
                <div>
                  <Image
                    width={210}
                    height={160}
                    src={photo(d.image)}
                    alt={d.name}
                  />
                  <button
                    className="chip"
                    disabled={!d.stock}
                    aria-label={"Add " + d.name}
                    onClick={() => edit(d)}
                  >
                    Add <Plus size={15} />
                  </button>
                </div>
              </article>
            ))}
        </section>
      ))}
      {dish && (
        <Prepare
          d={dish}
          names={names}
          me={me}
          close={() => edit(undefined)}
          save={(l) => {
            add(l);
            edit(undefined);
          }}
        />
      )}
    </section>
  );
}
