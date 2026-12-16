"use client";
import Link from "next/link";
import {
  CalendarCheck,
  UsersRound,
  Heart,
  Compass,
  Utensils,
} from "lucide-react";
import { Plan } from "./preferences";
import { Dining } from "../dining";
import { Discover } from "./discover";
import { Group } from "./group";
import { Place } from "./place";
import "./out.css";
import { Staff, Reserve, Bookings } from "../reserve";
export function Dineout({
  section,
  slug = "",
  tab,
}: {
  section: string;
  slug?: string;
  tab: string;
}) {
  const nav = [
    ["home", "Dineout", Utensils],
    ["discover", "Explore", Compass],
    ["group", "Plan together", UsersRound],
    ["saved", "Saved", Heart],
    ["bookings", "Bookings", CalendarCheck],
  ] as const;
  return (
    <div className="outlet">
      <nav className="do-nav" aria-label="Dineout">
        {nav.map(([id, name, Icon]) => (
          <Link
            key={id}
            href={"/dineout" + (id === "home" ? "" : "/" + id)}
            aria-current={section === id ? "page" : undefined}
          >
            <Icon size={18} />
            {name}
          </Link>
        ))}
      </nav>
      <div key={section + slug + tab} className="do-body">
        {section === "bookings" ? (
          <Bookings />
        ) : section === "group" ? (
          <Group />
        ) : section === "staff" ? (
          <Staff slug={slug} />
        ) : tab === "reserve" ? (
          <Reserve slug={slug} />
        ) : tab === "menu" || tab === "pay" || tab === "table" ? (
          <Dining slug={slug} screen={tab} />
        ) : (
          <Plan>
            {slug ? (
              <Place slug={slug} tab={tab} />
            ) : (
              <Discover section={section} />
            )}
          </Plan>
        )}
      </div>
      <p className="do-note">
        Competition demo · All menus, prices, ratings, offers, reservations,
        facilities and participation are simulated. Map pins and addresses are
        approximate. Photography illustrates the dining style.
      </p>
    </div>
  );
}
