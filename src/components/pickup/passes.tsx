import Image from "next/image";
import Link from "next/link";
import { Check, Clock3, Ticket } from "lucide-react";
import { active, balance, day, findDish, midnight, photo, special, tiers } from "@/lib/pickup";
import { money } from "@/lib/campus";
import { usePickup, date, hour } from "./shared";

export function Plans() {
  const {
    data: { pass, tickets, now },
    send,
    busy,
  } = usePickup();
  const { available, held, used } = balance(tickets, pass, now);
  const history = tickets.filter((ticket) => ticket.passId);
  const current = tiers.find((t) => t.id === pass?.tier);
  return (
    <>
      <header className="pk-header">
        <h1>Make lunch a habit</h1>
        <p>
          One prepaid pass covers 15 thalis over 30 days. Pick your days, skip the queue and pay separately
          for extras.
        </p>
      </header>
      {pass && current && (
        <div className="pk-pass">
          <div>
            <h2>
              <Ticket size={22} /> {current.name} pass
            </h2>
            <p>
              {date(pass.start)} – {date(pass.expires)} · {hour(pass.expires)} IST
            </p>
            <div
              className="pk-stamps"
              aria-label={used + " redeemed, " + held + " held, " + available + " available"}
            >
              {Array.from({ length: 15 }, (_, i) => (
                <span key={i} className={i < used ? "pk-used" : i < used + held ? "pk-held" : ""}>
                  {i < used ? <Check size={16} /> : i < used + held ? <Clock3 size={15} /> : i + 1}
                </span>
              ))}
            </div>
            <strong>
              {available} available · {held} held · {used} redeemed
            </strong>
            <Link className="pk-primary" href="/pickup">
              Reserve a meal
            </Link>
          </div>
          <div>
            <h3>{pass.expires > now ? "Pass calendar" : "Expired"}</h3>
            <div className="pk-calendar">
              {Array.from({ length: Math.ceil((pass.expires - midnight(pass.start)) / day) }, (_, i) => {
                const d = midnight(pass.start) + i * day;
                const reservations = tickets.filter((t) => t.passId === pass.id && midnight(t.slot) === d);
                return (
                  <span
                    key={i}
                    title={date(d)}
                    aria-current={d === midnight(now) ? "date" : undefined}
                    className={
                      reservations.some(active)
                        ? "pk-held"
                        : reservations.some((t) => t.status === "Collected")
                          ? "pk-used"
                          : ""
                    }
                  >
                    {date(d).split(" ")[0]}
                  </span>
                );
              })}
            </div>
            <small>Orange marks a reservation. Green marks a collected meal.</small>
          </div>
        </div>
      )}
      <div className="pk-today">
        <div>
          <h2>Today’s sabzi</h2>
          <p>
            {special(now)} · Tomorrow brings {special(now + day).toLowerCase()}.
          </p>
        </div>
        <p>Regular veg and Jain preparation available. Ask about shared equipment at the counter.</p>
      </div>
      <div className="pk-tiers">
        {tiers.map((t) => (
          <article key={t.id}>
            <Image
              alt={t.name + " serving suggestion"}
              src={photo(findDish(t.id))}
              width={440}
              height={245}
            />
            <div>
              <h2>{t.name}</h2>
              <p>{t.detail}.</p>
              <div className="pk-row">
                <strong>{money(t.pass / 15)} / meal</strong>
                <small>Walk-in {money(t.price)}</small>
              </div>
              <p className="pk-green">Save {money(t.price * 15 - t.pass)} over 15 meals</p>
              <small>Break even after {Math.ceil(t.pass / t.price)} meals.</small>
              <button
                className="pk-primary"
                disabled={busy || !!held || !!available}
                aria-label={"Activate " + t.name + " pass"}
                onClick={async () => {
                  if (await send({ kind: "activate", tier: t.id }, "Demo meal pass activated"))
                    window.scrollTo(0, 0);
                }}
              >
                {current === t && (available || held) ? "Current pass" : "Activate · " + money(t.pass)}
              </button>
            </div>
          </article>
        ))}
      </div>
      <div className="pk-rules">
        <h2>Using your pass</h2>
        <p>
          Choose a matching thali from the main canteen or student centre. At checkout you can hold one meal
          per ticket in place of a discount. Add drinks or snacks and pay the balance.
        </p>
        <p>
          Each collection spends one held meal. Cancel or reschedule before acceptance and before your pickup
          time. Cancellations and uncollected tickets that expire after 30 minutes release the hold. Unused
          meals expire with the pass.
        </p>
        <p>
          Only one pass can be active in this browser. Activation simulates payment. These illustrative menus
          may differ from the photos.
        </p>
        {!!history.length && (
          <>
            <h2>Reservations & redemption history</h2>
            {history.map((ticket) => (
              <div className="pk-row" key={ticket.id}>
                <span>
                  {date(ticket.slot)} · {hour(ticket.slot)}
                  <small>{ticket.lines.map((l) => findDish(l.item).name).join(", ")}</small>
                </span>
                <b>{active(ticket) ? "Held" : ticket.status === "Collected" ? "Redeemed" : "Released"}</b>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}
