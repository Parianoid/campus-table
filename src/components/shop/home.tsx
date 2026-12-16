import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  ChevronRight,
  ConciergeBell,
  ShoppingBasket,
  UsersRound,
  Store,
  Ticket,
  Motorbike,
  PartyPopper,
  Star,
  Clock3,
  BadgePercent,
  X,
} from "lucide-react";
import {
  dishes,
  restaurants,
  photo,
  money,
  type Restaurant,
  type Dish,
} from "@/lib/campus";
import { open, status } from "@/lib/basket";
import { ist, campaigns, expiry } from "@/lib/coupons";
import { useShop } from "./store";
import { SearchBox } from "./search";
import { Sheet } from "./ui";
import { PickupSummary } from "./pickup-summary";
export function RestaurantCard({ r }: { r: Restaurant }) {
  const { clock } = useShop();
  const deal = dishes.find((d) => d.vendor === r.name && d.offer);
  return (
    <Link href={"/restaurant/" + r.slug} className="vendor">
      <div>
        <Image src={photo(r.image)} alt={r.cuisine} width={420} height={265} />
        <b>
          {!open(r, clock)
            ? "Closed now"
            : r.name === "Momo Junction"
              ? "₹50 off momos"
              : deal
                ? "Save " +
                  money(deal.price - deal.offer!) +
                  " on select dishes"
                : "15% off above ₹199"}
        </b>
      </div>
      <div className="spread">
        <h3>{r.name}</h3>
        <span className="stars">
          <Star size={12} fill="currentColor" /> {r.rating}
        </span>
      </div>
      <p>
        {r.cuisine} · {r.area}
      </p>
      <small>
        <Clock3 size={14} /> {r.eta} · {r.distance} km
      </small>
    </Link>
  );
}
export function Shelf({ title, items }: { title: string; items: Dish[] }) {
  const { edit, clock } = useShop();
  items = items.filter(
    (d) =>
      d.stock > 0 &&
      open(
        restaurants.find((r) => r.name === d.vendor)!,
        clock,
      ),
  );
  return (
    !!items.length && (
      <section>
        <h2>{title}</h2>
        <div className="rail meals">
          {items.map((d) => (
            <button
              className="tile"
              key={d.id}
              onClick={() => edit({ dish: d })}
            >
              <Image src={photo(d.image)} alt="" width={290} height={195} />
              <strong>{d.name}</strong>
              <p>{d.vendor}</p>
              <b>{money(d.offer ?? d.price)}</b>
            </button>
          ))}
        </div>
      </section>
    )
  );
}
const shortcuts = [
  ["/market", "Instamart", ShoppingBasket],
  ["/pickup", "Campus pickup", Store],
  ["/party", "Party order", UsersRound],
  ["/passes", "Meal passes", Ticket],
  ["/dineout", "Dineout", ConciergeBell],
  ["/events", "Catering", PartyPopper],
] as const;
const categories = [
  ["Momos", "momos"],
  ["Biryani", "biryani"],
  ["Dosa", "dosa"],
  ["Pav bhaji", "pav-bhaji"],
  ["Rolls", "roll"],
  ["Pizza", "pizza"],
  ["Burgers", "burger"],
  ["Desserts", "brownie"],
];
export function Home() {
  const { history, clock } = useShop();
  const hour = ist(clock).getUTCHours();
  const [promo, reveal] = useState(false);
  const [intro, openIntro] = useState(false);
  const [banner, dismiss] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => {
      if (!localStorage.getItem("ct-welcome4")) {
        reveal(true);
        localStorage.setItem("ct-welcome4", "1");
      }
      if (Number(localStorage.getItem("ct-dismiss")) > Date.now())
        dismiss(false);
    }, 800);
    return () => clearTimeout(t);
  }, []);
  const recent = history.orders.flatMap((o) =>
    o.groups.flatMap((g) => g.lines.map((l) => l.id)),
  );
  const active = history.orders.find((o) =>
    o.groups.some(
      (g) =>
        !["Cancelled", "Rejected", "Delivered"].includes(status(o, g, clock)),
    ),
  );
  return (
    <div className="shop home">
      <SearchBox />
      <PickupSummary home />
      {active && (
        <Link href="/orders" className="spread panel">
          <b>Track order #{active.id.slice(0, 6)}</b>
          <ArrowRight />
        </Link>
      )}
      <section className="hero">
        <Image
          src="/food/feast.webp"
          alt="Biryani, momos and butter pav"
          width={810}
          height={540}
          priority
        />
        <div>
          <span>
            <Motorbike size={19} /> Multi-restaurant delivery
          </span>
          <h1>
            Different cravings.
            <br />
            One arrival.
          </h1>
          <p>
            Add food and groceries from different shops. Choose a shared
            delivery window at checkout.
          </p>
          <Link className="cta light" href="/food">
            Build your order <ArrowRight size={18} />
          </Link>
        </div>
        {promo && (
          <aside className="new row">
            <button onClick={() => openIntro(true)}>New · How it works</button>
            <button
              aria-label="Dismiss announcement"
              onClick={() => reveal(false)}
            >
              <X size={15} />
            </button>
          </aside>
        )}
      </section>
      {intro && (
        <Sheet
          title="One cart across campus"
          close={() => {
            openIntro(false);
            reveal(false);
          }}
        >
          <p>
            Add a dish, switch restaurants and add another. Groceries can join
            the same cart. Each shop keeps its own bill and coupon.
          </p>
          <p>
            Choose independent deliveries, a shared arrival window or one rider
            when the route fits. Arrival times are estimates.
          </p>
          <h3>First order · ₹70 off</h3>
          <p>
            Choose WELCOME on one merchant subtotal of ₹299 or more by {expiry}.
            Replaces item discounts.
          </p>
          <Link className="cta" href="/food">
            Choose a restaurant
          </Link>
        </Sheet>
      )}
      <div className="quick">
        {shortcuts.map(([url, label, Icon]) => (
          <Link href={url} key={label}>
            <span>
              <Icon size={24} />
            </span>
            {label}
          </Link>
        ))}
      </div>
      <section>
        <div className="spread">
          <h2>What are you craving?</h2>
          <Link className="action" href="/food">
            All food <ChevronRight size={17} />
          </Link>
        </div>
        <div className="rail cravings">
          {categories.map(([name, img]) => (
            <Link key={name} href={"/food?q=" + encodeURIComponent(name)}>
              <Image src={photo(img)} alt="" width={154} height={154} />
              {name}
            </Link>
          ))}
        </div>
      </section>
      {banner && (
        <div className="deal spread">
          <Link href="/offers">
            <BadgePercent /> <strong>Campus deals</strong> · Save up to ₹60 with
            STUDENT <ChevronRight size={18} />
          </Link>
          <button
            aria-label="Dismiss deals"
            onClick={() => {
              localStorage.setItem("ct-dismiss", String(clock + 86400000));
              dismiss(false);
            }}
          >
            <X size={17} />
          </button>
        </div>
      )}
      <Shelf
        title="Order again"
        items={dishes.filter((d) => recent.includes(d.id)).slice(0, 8)}
      />
      <section>
        <div className="spread">
          <h2>Popular near campus</h2>
          <Link className="action" href="/food">
            View all <ArrowRight size={16} />
          </Link>
        </div>
        <div className="rail restaurants">
          {restaurants
            .slice()
            .sort(
              (a, b) =>
                Number(open(b, clock)) - Number(open(a, clock)) ||
                b.reviews - a.reviews,
            )
            .map((r) => (
              <RestaurantCard key={r.slug} r={r} />
            ))}
        </div>
      </section>
      <Shelf
        title={
          hour >= 22 || hour < 6 ? "Late-night picks" : "Recommended for you"
        }
        items={dishes
          .filter(
            (d) =>
              Number(d.rating) >= 4.6 &&
              open(
                restaurants.find((r) => r.name === d.vendor)!,
                clock,
              ),
          )
          .slice(0, 10)}
      />
      <Shelf
        title="Student specials under ₹150"
        items={dishes.filter((d) => d.price < 15000).slice(0, 12)}
      />
      <Shelf
        title="Better together"
        items={dishes.filter((d) => d.components)}
      />
      <Shelf
        title="Trending near MPSTME"
        items={dishes
          .slice()
          .sort((a, b) => b.reviews - a.reviews)
          .slice(0, 8)}
      />
    </div>
  );
}
export function Offers() {
  const [show, select] = useState(-1);
  const [code, title, target, min] = campaigns[show] ?? campaigns[0];
  const go =
    target === "Instamart"
      ? "/market"
      : target === "All" || target === "Food"
        ? "/food"
        : "/restaurant/" + restaurants.find((r) => r.name === target)?.slug;
  return (
    <div className="shop">
      <h1>Campus deals</h1>
      <p>
        One code per merchant, applied to regular prices instead of item
        discounts. Campus pricing is open to all demo users.
      </p>
      <div className="cards">
        {campaigns.map(([code, title, target, min], i) => (
          <button
            key={code}
            className="voucher stack"
            onClick={() => select(i)}
          >
            <BadgePercent />
            <h3>{title}</h3>
            <span>
              {target} · {min ? "From ₹" + min : "Qualifying items"}
            </span>
            <strong>{code} →</strong>
          </button>
        ))}
      </div>
      {show >= 0 && (
        <Sheet title={code} close={() => select(-1)}>
          <h2>{title}</h2>
          <p>
            {target} · {min ? "Minimum ₹" + min : "Matching items only"} · Until{" "}
            {expiry} IST
          </p>
          <p>Choose the code in your cart to compare final prices.</p>
          <Link className="cta" href={go}>
            Browse {target === "All" ? "food" : target}
          </Link>
        </Sheet>
      )}
    </div>
  );
}
