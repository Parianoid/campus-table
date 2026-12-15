import { useState } from "react";
import { ChefHat, CircleCheck, Clock, PackageCheck } from "lucide-react";
import { money } from "@/lib/campus";
import { active, canteens, findDish, loadOf, minute, special, times, type Ticket } from "@/lib/pickup";
import { usePickup, date, hour, label, packing, Slots } from "./shared";

const reference = (t: Ticket) => t.id.slice(0, 8).toUpperCase();
const location = (t: Ticket) => canteens[t.canteen].campus + " · " + canteens[t.canteen].name;
const when = (t: Ticket) => date(t.slot) + " · " + hour(t.slot);

function Reservation({ ticket: t }: { ticket: Ticket }) {
  const { data, send, busy } = usePickup();
  const [edit, setEdit] = useState(false);
  const [slot, setSlot] = useState(0);
  const loads = [...data.loads];
  const i = loads.findIndex((l) => JSON.stringify(l) === JSON.stringify(loadOf(t)));
  if (i >= 0) loads.splice(i, 1);
  const options = edit
    ? times(data.now, t.canteen, t.lines, loads).filter(
        (time) => time !== t.slot && (!t.passId || time < (data.pass?.expires || 0)),
      )
    : [];
  return (
    <article className="pk-ticket">
      <div className="pk-row">
        <h3>{when(t)}</h3>
        <b className="pk-green" role="status">
          {t.status}
        </b>
      </div>
      <p>
        {location(t)} · {t.name}
      </p>
      {active(t) && (
        <>
          <div className="pk-code">
            <span>Pickup code</span>
            <strong>{t.code}</strong>
          </div>
          <progress
            max={t.packs.length}
            value={t.packs.filter((p) => p.ready).length}
            aria-label="Prepared items"
          />
          <p role="status">
            {t.status === "Ready for pickup"
              ? "Ready! Show your code at the counter."
              : t.status === "Delayed"
                ? "The kitchen needs more time. Watch for a ready update here."
                : "Keep this page open for ready updates."}{" "}
            Collect by {hour(t.slot + 30 * minute)}.
          </p>
        </>
      )}
      <details>
        <summary>
          Receipt · {money(t.total)}
          {t.passId && " + 1 credit"}
        </summary>
        <p>
          Ticket {reference(t)} · {t.payment} demo
        </p>
        {t.lines.map((line, index) => (
          <div key={index} className="pk-row">
            <div>
              {label(line)}
              <small>{packing(line)}</small>
            </div>
            {money(line.count * findDish(line.item).price)}
          </div>
        ))}
        {!!t.saved && (
          <p className="pk-green">
            {t.passId ? "Thali credit" : "CAMPUS10"} −{money(t.saved)}
          </p>
        )}
        {["Cancelled", "Expired"].includes(t.status) && (
          <p>
            {t.passId && "Credit released. "}
            {t.status === "Cancelled" && "Simulated payment reversed."}
          </p>
        )}
      </details>
      {t.status === "Confirmed" && t.slot > data.now && (
        <>
          <div className="pk-wrap">
            <button onClick={() => setEdit(!edit)}>{edit ? "Close" : "Reschedule"}</button>
            <button
              disabled={busy}
              onClick={() => {
                if (window.confirm("Cancel this pickup and release any reserved credit?"))
                  void send({ kind: "cancel", id: t.id }, "Pickup cancelled");
              }}
            >
              Cancel pickup
            </button>
          </div>
          {edit && (
            <>
              <Slots times={options} value={slot} select={setSlot} now={data.now} />
              <button
                className="pk-primary"
                disabled={busy || !options.includes(slot)}
                onClick={async () => {
                  if (await send({ kind: "reschedule", id: t.id, slot }, "Pickup rescheduled"))
                    setEdit(false);
                }}
              >
                Confirm new time
              </button>
            </>
          )}
        </>
      )}
    </article>
  );
}

export function Reservations() {
  const { data } = usePickup();
  const previous = data.tickets.filter((t) => !active(t));
  if (!data.tickets.length) return null;
  return (
    <div className="pk-history">
      {!!data.tickets.some(active) && (
        <>
          <h2>Pickup tickets</h2>
          <div className="pk-grid">
            {data.tickets.filter(active).map((t) => (
              <Reservation key={t.id} ticket={t} />
            ))}
          </div>
        </>
      )}
      {!!previous.length && (
        <details>
          <summary>Past pickups ({previous.length})</summary>
          <div className="pk-grid">
            {previous.map((t) => (
              <Reservation key={t.id} ticket={t} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function KitchenTicket({ ticket: t }: { ticket: Ticket }) {
  const { send, busy } = usePickup();
  const [code, setCode] = useState("");
  return (
    <article className="pk-ticket">
      <div className="pk-row">
        <h3>{t.name}</h3>
        <b>{t.status}</b>
      </div>
      <strong>{when(t)}</strong>
      <small>
        {location(t)} · #{reference(t)}
      </small>
      {t.packs.map((pack, i) => (
        <div key={i} className="pk-pack">
          <b>
            {pack.ready && <CircleCheck size={15} />} {label(pack)}
          </b>
          <small>
            {findDish(pack.item).station} · {packing(pack)}
          </small>
        </div>
      ))}
      {t.status === "Confirmed" && (
        <button
          className="pk-primary"
          disabled={busy}
          onClick={() => send({ kind: "accept", id: t.id }, "Order accepted")}
        >
          Accept order
        </button>
      )}
      {t.status === "Preparing" && (
        <button
          disabled={busy}
          onClick={() => send({ kind: "delay", id: t.id }, "Customer notified of delay")}
        >
          Report delay
        </button>
      )}
      {t.status === "Ready for pickup" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send({ kind: "collect", id: t.id, code }, "Collection confirmed");
          }}
        >
          <label>
            Pickup code
            <input
              required
              autoComplete="off"
              placeholder="Enter the student’s code"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <button className="pk-primary" disabled={busy}>
            Confirm collection
          </button>
        </form>
      )}
    </article>
  );
}

export function Kitchen() {
  const { data, busy, send } = usePickup();
  const [pin, setPin] = useState("");
  const [station, setStation] = useState("");
  const tickets = data.tickets.filter(active).sort((a, b) => a.slot - b.slot);
  const batches = new Map<string, { ticket: Ticket; index: number }[]>();
  for (const ticket of tickets.filter((t) => ["Preparing", "Delayed"].includes(t.status))) {
    ticket.packs.forEach((p, index) => {
      if (p.ready) return;
      const key = JSON.stringify([ticket.slot, ticket.canteen, p.item, p.prep, p.option, p.note]);
      const items = batches.get(key) || [];
      items.push({ ticket, index });
      batches.set(key, items);
    });
  }
  const queue = [...batches.entries()];
  const stations = [
    ...new Set(queue.map(([, items]) => findDish(items[0].ticket.packs[items[0].index].item).station)),
  ];
  const selected = stations.includes(station) ? station : "";
  return (
    <>
      <header className="pk-header">
        <h1>Pickup kitchen</h1>
        <p>
          {data.staff
            ? "Staff access · All campus orders"
            : data.canUnlock
              ? "Unlock the staff queue to manage pickups."
              : "Demo counter · Only orders from this browser"}
        </p>
      </header>
      {data.canUnlock &&
        (data.staff ? (
          <button onClick={() => send({ pin: "" }, "Kitchen locked")}>Lock kitchen</button>
        ) : (
          <form
            className="pk-wrap"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await send({ pin }, "Kitchen unlocked")) setPin("");
            }}
          >
            <label>
              Kitchen PIN
              <input
                type="password"
                autoComplete="off"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
            </label>
            <button className="pk-primary" disabled={busy}>
              Unlock
            </button>
          </form>
        ))}
      {(!data.canUnlock || data.staff) && (
        <div className="pk-kitchen">
          <div>
            <h2>
              <Clock size={23} /> Incoming & packing
            </h2>
            {!tickets.length && (
              <div className="pk-empty">No active tickets. New orders appear automatically.</div>
            )}
            {tickets.map((t) => (
              <KitchenTicket key={t.id} ticket={t} />
            ))}
          </div>
          <section>
            <h2>
              <ChefHat size={24} /> Prep queue
            </h2>
            <p>
              Group matching preparations. Keep Jain ingredients, tools and packing separate. Label every
              pack.
            </p>
            {!queue.length && (
              <div className="pk-empty">
                <PackageCheck size={30} /> Accept an order to see its station assignments.
              </div>
            )}
            {!!queue.length && (
              <div className="pk-scroll">
                {["", ...stations].map((s) => (
                  <button key={s} aria-pressed={s === selected} onClick={() => setStation(s)}>
                    {s || "All stations"}
                  </button>
                ))}
              </div>
            )}
            {queue.map(([key, items]) => {
              const { ticket, index } = items[0];
              const pack = ticket.packs[index];
              const dish = findDish(pack.item);
              if (selected && selected !== dish.station) return null;
              const prepare = (entries: typeof items) =>
                send(
                  {
                    kind: "ready",
                    items: entries.map((item) => ({ id: item.ticket.id, index: item.index })),
                  },
                  "Packing status updated",
                );
              return (
                <article key={key} className="pk-batch">
                  <small>
                    {location(ticket)} · {when(ticket)}
                  </small>
                  <div className="pk-row">
                    <h3>
                      {items.reduce((n, item) => n + item.ticket.packs[item.index].count, 0)} × {dish.name}
                    </h3>
                    <b>{dish.station}</b>
                  </div>
                  <b className="pk-green">
                    {packing(pack)} {dish.station === "Thali" && " · " + special(ticket.slot)}
                  </b>
                  {items.map(({ ticket: t, index: i }) => (
                    <div className="pk-row" key={t.id + i}>
                      <span>
                        {t.name} × {t.packs[i].count}
                        <small>
                          #{reference(t)} · Pack {i + 1}/{t.packs.length}
                        </small>
                      </span>
                      <button disabled={busy} onClick={() => prepare([{ ticket: t, index: i }])}>
                        Mark ready
                      </button>
                    </div>
                  ))}
                  {items.length > 1 && (
                    <button className="pk-primary" disabled={busy} onClick={() => prepare(items)}>
                      Finish batch
                    </button>
                  )}
                </article>
              );
            })}
          </section>
        </div>
      )}
    </>
  );
}
