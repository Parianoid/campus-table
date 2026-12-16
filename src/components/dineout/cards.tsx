import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  Heart,
  Star,
  BadgePercent,
  ArrowRight,
  ArrowLeft,
  Columns2,
  Clock3,
} from "lucide-react";
import { money } from "@/lib/campus";
import { front, type Listing } from "@/lib/outings";
import { linkTo, timeText } from "@/lib/venues";
import { hour } from "@/lib/reserve";
import { Sheet } from "../shop/ui";
import { usePlan } from "./preferences";
export function Card({ entry }: { entry: Listing }) {
  const { v, km, times, discount, estimate } = entry;
  const { saved, toggleSaved, compare, toggleCompare, f, pending, failed } =
    usePlan();
  const active = saved.includes(v.slug);
  const pinned = compare.includes(v.slug);
  return (
    <article className="do-card">
      <Link href={linkTo(v)}>
        <div className="do-image">
          <Image
            src={front(v)}
            alt={"Illustrative setting · " + v.name}
            width={500}
            height={320}
          />
          <span>
            <BadgePercent size={17} /> Up to {discount}% off
          </span>
        </div>
        <div className="spread">
          <h3>{v.name}</h3>
          <b className="stars">
            <Star size={12} fill="currentColor" />
            {v.diningRating.toFixed(1)}
          </b>
        </div>
        <p>
          {v.cuisine} · {money(v.priceForTwo)} for two
        </p>
        <p>
          {v.area} · {km} km
        </p>
      </Link>
      <button
        className="do-save"
        aria-label={"Save " + v.name}
        aria-pressed={active}
        onClick={() => toggleSaved(v.slug)}
      >
        <Heart size={19} fill={active ? "currentColor" : "none"} />
      </button>
      <div className="spread do-slot">
        <Link
          href={
            linkTo(v, "reserve") +
            "?date=" +
            f.date +
            "&guests=" +
            f.guests +
            "&time=" +
            (times[0] ? hour(times[0]) : f.time)
          }
        >
          <Clock3 size={16} />{" "}
          {pending || failed
            ? "Check tables"
            : times[0]
              ? timeText(times[0]) + " available"
              : "Join waitlist"}
        </Link>
        <button
          aria-label={"Compare " + v.name}
          aria-pressed={pinned}
          onClick={() => toggleCompare(v.slug)}
        >
          <Columns2 size={18} /> {pinned ? "Added" : "Compare"}
        </button>
      </div>
      {(f.sort === 3 || f.sort === 6) && (
        <small>
          {money(estimate.total)} estimate for {f.guests} ·{" "}
          {estimate.code || "standard"}
        </small>
      )}
    </article>
  );
}
export function Rail({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children: ReactNode;
}) {
  return (
    <section className="do-shelf">
      <div className="spread">
        <h2>{title}</h2>
        <div className="row">
          {href && (
            <Link href={href} className="action">
              View all
            </Link>
          )}
          {[-1, 1].map((sign) => (
            <button
              key={sign}
              aria-label={(sign < 0 ? "Previous " : "Next ") + title}
              className="circle"
              onClick={(e) => {
                const rail = e.currentTarget
                  .closest("section")!
                  .querySelector(".do-rail")!;
                rail.scrollBy({
                  left: sign * rail.clientWidth * 0.82,
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                });
              }}
            >
              {sign < 0 ? <ArrowLeft size={17} /> : <ArrowRight size={17} />}
            </button>
          ))}
        </div>
      </div>
      <div className="do-rail">{children}</div>
    </section>
  );
}
export function Comparison({ all }: { all: Listing[] }) {
  const { compare, toggleCompare, f } = usePlan();
  const [view, show] = useState(false);
  if (!compare.length) return null;
  return (
    <>
      <button className="do-compare" onClick={() => show(true)}>
        Compare {compare.length} of 3 <ArrowRight size={17} />
      </button>
      {view && (
        <Sheet title="Compare restaurants" close={() => show(false)}>
          <p>
            Estimated bill for {f.guests} with tax and the best qualifying
            reserved table offer, paying by card.
          </p>
          {compare.map((id) => {
            const item = all.find((x) => x.v.slug === id);
            if (!item) return null;
            const { v, km, estimate, times } = item;
            return (
              <div className="panel stack" key={id}>
                <div className="spread">
                  <Link href={linkTo(v)}>
                    <h3>{v.name} ↗</h3>
                  </Link>
                  <button className="action" onClick={() => toggleCompare(id)}>
                    Remove
                  </button>
                </div>
                <p>
                  {km} km · {v.diningRating} ★ · {v.cuisine}
                </p>
                <b>
                  {money(estimate.total)} · {estimate.code || "Regular price"}
                </b>
                <small>{[...v.seating, ...v.facilities].join(" · ")}</small>
                <Link
                  className="chip"
                  href={
                    linkTo(v, "reserve") +
                    "?date=" +
                    f.date +
                    "&guests=" +
                    f.guests
                  }
                >
                  {times.length
                    ? timeText(times[0]) + " · Reserve"
                    : "Check availability"}
                </Link>
              </div>
            );
          })}
        </Sheet>
      )}
    </>
  );
}
