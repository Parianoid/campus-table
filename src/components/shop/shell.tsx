"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  MapPin,
  ChevronDown,
  ShoppingBag,
  House,
  Store,
  Users,
  ReceiptText,
  ShoppingBasket,
  BadgePercent,
  Utensils,
  ConciergeBell,
  Ticket,
  Check,
  Sparkles,
} from "lucide-react";
import { gates } from "@/lib/routing";
import { money } from "@/lib/campus";
import { useShop } from "./store";
import { Customize } from "./customize";
import { Sheet } from "./ui";
const tabs = [
  ["/", "Home", House],
  ["/food", "Food", Utensils],
  ["/market", "Instamart", ShoppingBasket],
  ["/pickup", "Pickup", Store],
  ["/passes", "Meal pass", Ticket],
  ["/party", "Party", Users],
  ["/offers", "Offers", BadgePercent],
  ["/orders", "Orders", ReceiptText],
  ["/dineout", "Dineout", ConciergeBell],
  ["/drops", "Drops", Sparkles],
] as const;
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const root = "/" + path.split("/")[1];
  const { bill, cart, change, message, editing, clock } = useShop();
  const [location, select] = useState(false);
  const count = cart.lines.reduce((s, l) => s + l.qty, 0);
  const nav = tabs.map(([url, label, Icon]) => (
    <Link
      key={url}
      href={url}
      aria-current={
        root === url || (root === "/restaurant" && url === "/food")
          ? "page"
          : undefined
      }
    >
      <Icon size={19} />
      {label}
    </Link>
  ));
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header className="top">
        <div className="frame spread">
          <Link href="/" className="brand" aria-label="Campus Table home">
            <span>
              <Utensils size={24} strokeWidth={2.8} />
            </span>
            <b>
              campus<span>table</span>
            </b>
          </Link>
          <button className="loc" onClick={() => select(true)}>
            <MapPin size={20} />
            <span>
              <strong>{gates[cart.gate].name}</strong>
              <small>{gates[cart.gate].address}</small>
            </span>
            <ChevronDown size={16} />
          </button>
          <nav>{nav[9]}{nav[1]}{nav[8]}{nav.slice(2,7)}</nav>
          <div className="row">
            <Link className="desktop" href="/orders" aria-label="Orders">
              <ReceiptText />
            </Link>
            <Link
              className="bag"
              href="/cart"
              aria-label={"Cart, " + count + " items"}
            >
              <ShoppingBag size={19} />
              <span>Cart</span>
              {count > 0 && <b key={count}>{count}</b>}
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="frame">
        {clock ? (
          children
        ) : (
          <div className="skeleton" role="status">
            Loading Campus Table…
          </div>
        )}
      </main>
      <footer className="frame">
        <div className="wrap">
          {nav}
          <Link href="/events">Event catering</Link>
          <Link href="/kitchen">Demo kitchen</Link>
        </div>
        <p>
          Campus Table · MPSTME Mumbai. Illustrative menus, prices, ratings,
          stock and travel estimates. All payments and fulfilment are simulated.
        </p>
      </footer>
      <nav className="bottom">
        {nav[0]}
        {nav[9]}
        {nav[8]}
        {nav[2]}
        {nav[3]}
        {nav[5]}
        {nav[7]}
      </nav>
      {!!count &&
        ["/", "/food", "/restaurant", "/market", "/offers"].includes(root) && (
          <Link href="/cart" className="floating">
            <ShoppingBag size={19} />
            {count} {count === 1 ? "item" : "items"} · {money(bill.total)}
            <strong>View cart →</strong>
          </Link>
        )}
      <div role="status" className={message ? "toast" : ""}>
        {message}
      </div>
      {location && (
        <Sheet title="Deliver to" close={() => select(false)}>
          {gates.map((g, gate) => (
            <button
              key={g.name}
              className="choice spread"
              aria-pressed={gate === cart.gate}
              onClick={() => {
                change({ ...cart, gate });
                select(false);
              }}
            >
              <span>
                <strong>{g.name}</strong>
                <small>{g.address}</small>
              </span>
              {cart.gate === gate && <Check />}
            </button>
          ))}
        </Sheet>
      )}
      {editing && <Customize {...editing} />}
    </>
  );
}
