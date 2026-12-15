"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, Leaf, Minus, Plus, Search, ShoppingBag, Utensils } from "lucide-react";
import { dishes, money, photo, restaurants, type Dish } from "@/lib/campus";
import { extras, line, options } from "@/lib/options";
import { eligible, partyPrice, preparations, type Member, type Party } from "@/lib/party";
import { products } from "@/lib/products";
import { open } from "@/lib/basket";
import type { Mutation } from "./session";
import styles from "./party.module.css";

export type Editor = { change: Mutation; pending: boolean };
export function Counter({
  label,
  value,
  max,
  min = 0,
  onChange,
  pending,
}: {
  label: string;
  value: number;
  max: number;
  min?: number;
  onChange: (d: number) => void;
  pending?: boolean;
}) {
  return (
    <div className={styles.counter}>
      <button
        aria-label={`Remove one ${label}`}
        disabled={pending || value <= min}
        onClick={() => onChange(-1)}
      >
        <Minus />
      </button>
      <strong aria-live="polite" key={value}>
        {value}
      </strong>
      <button aria-label={`Add one ${label}`} disabled={pending || value >= max} onClick={() => onChange(1)}>
        <Plus />
      </button>
    </div>
  );
}

export function Customize({
  dish,
  member,
  change,
  pending,
  close,
}: { dish: Dish; member: Member; close: () => void } & Editor) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const fields = options(dish);
  const [picks, set] = useState(() =>
    line(dish.id, 1, dish).picks.map((value, index) =>
      fields[index].label === "Preparation"
        ? (preparations(dish).find((prep) => eligible(dish, prep, member.diet)) ?? value)
        : value,
    ),
  );
  const price = partyPrice(dish) + extras(dish, picks);
  return (
    <>
      <p>
        {dish.note} · {dish.portion}
      </p>
      <small>
        Listed allergens · {dish.allergens.join(", ") || "No information"}. Shared kitchen, cross-contact
        possible.
      </small>
      {fields.map(({ label, options }, index) => (
        <fieldset key={label}>
          <legend>{label}</legend>
          <div className={styles.row}>
            {Object.entries(options).map(([name, fee]) => (
              <button
                key={name}
                aria-pressed={picks[index] === name}
                disabled={label === "Preparation" && !eligible(dish, name, member.diet)}
                onClick={() => set((current) => current.map((v, i) => (index === i ? name : v)))}
              >
                {picks[index] === name && <Check />}
                {name}
                {!!fee && ` +${money(fee)}`}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <label>
        Kitchen instructions
        <input
          maxLength={160}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Pack chutney separately"
        />
      </label>
      <div className={styles.sticky}>
        <Counter
          label="pack"
          value={qty}
          min={1}
          max={Math.min(6, dish.stock)}
          onChange={(delta) => setQty(qty + delta)}
        />
        <button
          className={styles.cta}
          disabled={pending}
          onClick={async () => {
            if (await change({ action: "add", dish: dish.id, picks, quantity: qty, note })) close();
          }}
        >
          Add · {money(qty * price)}
        </button>
      </div>
    </>
  );
}

export function VendorPicker({ vendor, choose }: { vendor: string; choose: (name: string) => void }) {
  const [query, set] = useState("");
  const [initial] = useState(vendor);
  const choices = [...restaurants]
    .sort((a, b) => Number(b.name === initial) - Number(a.name === initial))
    .filter((item) =>
      (item.name + " " + item.cuisine + " " + item.area).toLowerCase().includes(query.trim().toLowerCase()),
    );
  return (
    <>
      <label className={styles.search}>
        <Search />
        <input
          type="search"
          aria-label="Search restaurants"
          placeholder="Restaurant, cuisine or area"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className={styles.vendors}>
        {choices.map((item) => (
          <button key={item.name} onClick={() => choose(item.name)} aria-pressed={vendor === item.name}>
            <Image src={photo(item.image)} alt="" width={76} height={76} />
            <span>
              {item.name}
              <small>
                {item.cuisine} · {item.eta}
              </small>
            </span>
            {item.name === vendor && <Check />}
          </button>
        ))}
      </div>
      {!choices.length && <p>Try a different restaurant or area.</p>}
    </>
  );
}

export function Menu({
  now,
  party,
  member,
  pending,
  change,
  select,
}: { party: Party; member: Member; now: number; select: (dish: Dish) => void } & Editor) {
  const [vendor, setVendor] = useState(party.vendor);
  const [query, setQuery] = useState("");
  const [market, setMarket] = useState(false);
  const host = member.id === party.host;
  const available = restaurants.some((r) => r.name === vendor && open(r, now));
  const q = query.trim().toLowerCase();
  const restaurantsInOrder = [...restaurants].sort(
    (a, b) => Number(b.name === party.vendor) - Number(a.name === party.vendor),
  );
  const menu = dishes.filter(
    (item) =>
      item.vendor === vendor &&
      (item.name + " " + item.kind + " " + item.ingredients.join(" ")).toLowerCase().includes(q) &&
      preparations(item).some((prep) => eligible(item, prep, member.diet)),
  );
  const items = products.filter((item) => (item.name + " " + item.brand).toLowerCase().includes(q));
  return (
    <div className={styles.menu}>
      {host && (
        <div className={styles.row}>
          <button
            aria-pressed={!market}
            onClick={() => {
              setMarket(false);
              setQuery("");
            }}
          >
            <Utensils />
            Food
          </button>
          {
            <button
              aria-pressed={market}
              onClick={() => {
                setMarket(true);
                setQuery("");
              }}
            >
              <ShoppingBag />
              Instamart
            </button>
          }
        </div>
      )}
      {market ? (
        <p>Groceries go on your share as host.</p>
      ) : (
        <div className={styles.rail}>
          {restaurantsInOrder.map((r) => (
            <button
              key={r.name}
              aria-pressed={vendor === r.name}
              onClick={() => {
                setVendor(r.name);
                setQuery("");
              }}
            >
              <Image src={photo(r.image)} alt="" width={42} height={42} />
              {r.name}
              {!open(r, now) && " · Closed"}
            </button>
          ))}
        </div>
      )}
      <h2>{market ? "Instamart" : vendor}</h2>
      <label className={styles.search}>
        <Search />
        <input
          type="search"
          aria-label="Search this menu"
          placeholder={market ? "Search groceries" : "Find a dish"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {market
        ? items.map((p) => (
            <article key={p.id}>
              <Image
                unoptimized
                src={p.image}
                alt=""
                width={80}
                height={80}
                style={{ objectFit: "contain" }}
              />
              <div>
                <strong>{p.name}</strong>
                <small>{p.pack}</small>
                {money(p.price)}
              </div>
              <Counter
                pending={pending}
                value={party.grocery[p.id] ?? 0}
                max={Math.min(10, p.stock)}
                label={p.name}
                onChange={(delta) => void change({ action: "grocery", product: p.id, delta })}
              />
            </article>
          ))
        : menu.map((d) => (
            <article key={d.id}>
              <Image src={photo(d.image)} alt="" width={88} height={88} />
              <div>
                <strong>
                  {d.veg && <Leaf aria-label="Vegetarian" color="#168044" />} {d.name}
                </strong>
                <small>
                  {d.portion} · {d.veg ? "Veg" : "Non-veg"}
                  {d.jain ? " · Jain available" : ""}
                </small>
                {money(partyPrice(d))}
              </div>
              <button
                disabled={!available || !d.stock || pending}
                aria-label={`Add ${d.name}`}
                onClick={() => select(d)}
              >
                {!available ? "Closed" : d.stock ? "Add" : "Sold out"} {available && !!d.stock && <Plus />}
              </button>
            </article>
          ))}
      {!(market ? items : menu).length && (
        <p>No matches here. Try another search{!market && " or check your preferences"}.</p>
      )}
      <small>Illustrative menu, prices and availability. Shared kitchens may have cross-contact.</small>
    </div>
  );
}
