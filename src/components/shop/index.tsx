"use client";
import { Home, Offers } from "./home";
import { PickupView } from "../pickup";
import "./shop.css";
import { PartyView } from "../party/view";
import { useSearchParams } from "next/navigation";
import { Market } from "../market";
import { useShop } from "./store";
import { Food } from "./food";
export function Shop({ section, id }: { section: string; id?: string }) {
  const params = useSearchParams();
  const { grocery, quantity, history } = useShop();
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
  if (section === "pickup" || section === "passes" || section === "kitchen")
    return <PickupView screen={section} />;
  if (section === "offers") return <Offers />;
  return <Home />;
}
