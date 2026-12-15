"use client";
import { Home, Offers } from "./home";
import { PickupView } from "../pickup";
import "./shop.css";
import { PartyView } from "../party/view";
import { useSearchParams } from "next/navigation";
import { Market } from "../market";
import { useShop } from "./store";
import { Food } from "./food";
import { Cart } from "./cart";
import { Orders, Events } from "./orders";
export function Shop({ section, id }: { section: string; id?: string }) {
  const params = useSearchParams();
  const { grocery, quantity, history } = useShop();
  if (section === "cart") return <Cart />;
  if (section === "orders") return <Orders />;
  if (section === "events") return <Events />;
  if (section === "kitchen")
    return (
      <div className="shop">
        <PickupView screen="kitchen" />
        <Events kitchen />
        <Orders kitchen />
      </div>
    );
  if (section === "food" || section === "restaurant")
    return (
      <Food
        key={id ?? params.get("q") ?? "food"}
        slug={id}
        q={params.get("q") ?? ""}
      />
    );
  if (section === "market")
    return (
      <Market
        id={id}
        add={grocery}
        quantity={quantity}
        recent={history.orders.flatMap((o) =>
          o.groups.flatMap((g) => g.lines.map((l) => l.id)),
        )}
      />
    );
  if (section === "party")
    return (
      <PartyView
        invite={params.get("room") ?? undefined}
        restaurant={params.get("restaurant") ?? undefined}
      />
    );
  if (section === "pickup" || section === "passes")
    return <PickupView screen={section} />;
  if (section === "offers") return <Offers />;
  return <Home />;
}
