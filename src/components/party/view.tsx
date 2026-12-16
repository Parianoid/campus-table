"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleCheck,
  Clock3,
  Copy,
  Leaf,
  PartyPopper,
  QrCode,
  Share2,
  SlidersHorizontal,
  Trash2,
  UserRoundPlus,
  UsersRound,
  X,
} from "lucide-react";
import { money, restaurants, type Dish } from "@/lib/campus";
import { gates } from "@/lib/routing";
import { useShop } from "../shop/store";
import { diets, groceryItems, lineTotal, partyBill, partyDish, type Member, type Party } from "@/lib/party";
import { Disco } from "./disco";
import { ReceiptDetails } from "./experience";
import { Customize, Menu, VendorPicker, type Editor } from "./menu";
import { useParty } from "./session";
import styles from "./party.module.css";

type Panel = "invite" | "profile" | "leave" | "checkout" | Dish | { remove: Member } | null;

function Sheet({
  title,
  children,
  close,
  error,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  error: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={styles.sheet}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className={styles.between}>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}

function Invite({ id }: { id: string }) {
  const [src, setSrc] = useState("");
  const [status, setStatus] = useState("");
  const url = location.origin + "/party?room=" + id;
  useEffect(() => {
    void import("qrcode")
      .then((qr) => qr.toDataURL(url, { margin: 2, width: 340, color: { dark: "#251448" } }))
      .then(setSrc)
      .catch(() => setStatus("Use the invite link below."));
  }, [url]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied.");
    } catch {
      setStatus("Select the link and copy it to your clipboard.");
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "Join my Campus Table party", url });
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) void copy();
    }
  };
  return (
    <>
      <p>Scan to join on another device. Anyone with this link can join and see the group order.</p>
      {src && (
        <Image
          unoptimized
          src={src}
          width={220}
          height={220}
          alt="QR code to join this party"
          className={styles.qr}
        />
      )}
      <input aria-label="Party link" value={url} readOnly onFocus={(e) => e.target.select()} />
      <div className={styles.row}>
        <button onClick={copy}>
          <Copy />
          Copy invite
        </button>
        <button className={styles.cta} onClick={share}>
          <Share2 />
          Share
        </button>
      </div>
      <small role="status">{status}</small>
    </>
  );
}

function Preferences({ member, change, pending, close }: { member: Member; close: () => void } & Editor) {
  const [diet, setDiet] = useState(member.diet);
  const [amount, setAmount] = useState(member.budget === null ? "" : String(member.budget / 100));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await change({
            action: "profile",
            diet,
            budget: amount === "" ? null : Math.round(Number(amount) * 100),
          })
        )
          close();
      }}
    >
      <fieldset>
        <legend>Show meals that fit</legend>
        <div className={styles.row}>
          {diets.map((choice) => (
            <button type="button" key={choice} aria-pressed={diet === choice} onClick={() => setDiet(choice)}>
              {choice !== "Any" && <Leaf />}
              {choice}
            </button>
          ))}
        </div>
      </fieldset>
      <small>
        Choose Jain for listed Jain preparations. No onion or garlic may still include root vegetables. Shared
        kitchens may have cross-contact.
      </small>
      <label>
        Your maximum share in ₹
        <input
          type="number"
          min={0}
          step="0.01"
          max={10000}
          placeholder="No limit"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <input
        type="range"
        aria-label="Budget in rupees"
        min={0}
        max={1000}
        step={10}
        value={amount || 0}
        onChange={(e) => setAmount(e.target.value)}
      />
      <small>Includes your delivery share and any groceries you buy as host. Leave blank for no limit.</small>
      <button disabled={pending} className={styles.cta}>
        Save preferences
      </button>
    </form>
  );
}

function Hero({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.hero}>
      <div>
        <h1>{title}</h1>
        {children}
        <Link href="/dineout/group">Dining out? Plan a table together →</Link>
      </div>
      <Disco />
    </div>
  );
}

function Lobby({
  vendor,
  invited,
  resume,
  gate,
  change,
  pending,
  error,
}: { vendor: string; invited: boolean; resume: string; gate: number; error: string } & Editor) {
  const [selected, setSelected] = useState(vendor);
  const [duration, setDuration] = useState(30);
  const [name, setName] = useState("");
  return (
    <>
      <Hero title={invited ? "You’re invited!" : "Party orders"}>
        <p>
          {invited
            ? `Join the table at ${selected}. Pick your own food and see your share before the host orders.`
            : "Invite friends, mix restaurants and get every meal packed by name."}
        </p>
      </Hero>
      {!invited && resume && (
        <Link className={styles.resume} href={"/party?room=" + resume}>
          <UsersRound />
          Open your last party
          <ArrowRight />
        </Link>
      )}
      <div className={styles.grid}>
        {!invited && (
          <section className={styles.menu}>
            <h2>Where should we start?</h2>
            <VendorPicker vendor={selected} choose={setSelected} />
          </section>
        )}
        <form
          className={styles.ticket}
          onSubmit={(e) => {
            e.preventDefault();
            void change({ action: invited ? "join" : "create", vendor: selected, duration, name, gate });
          }}
        >
          <h2>{selected}</h2>
          <strong>Delivery to {gates[gate].name}</strong>
          {invited ? (
            <p>People in this group will see your name, meal choices, preferences and share.</p>
          ) : (
            <p>Add other restaurants and groceries once your party starts.</p>
          )}
          <label>
            Your name
            <input
              required
              autoComplete="given-name"
              placeholder="Name for your pack"
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {!invited && (
            <fieldset>
              <legend>Time to order</legend>
              <div className={styles.row}>
                {[10, 20, 30, 60].map((m) => (
                  <button type="button" key={m} aria-pressed={duration === m} onClick={() => setDuration(m)}>
                    {m} min
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <button className={styles.cta} disabled={pending || !name.trim()}>
            {pending ? "Connecting…" : invited ? "Join party" : "Create party"} <ArrowRight />
          </button>
          <small>Up to 12 people · Simulated payment</small>
        </form>
      </div>
    </>
  );
}

function Receipt({ party, me }: { party: Party; me: Member }) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  const receipt = party.receipt!;
  const mine = receipt.shares.find((s) => s.name === me.name);
  return (
    <>
      <Hero title="Order placed">
        <p>Confirmed for {party.members.length} · Demo payment</p>
      </Hero>
      <div className={styles.grid}>
        <div className={styles.ticket}>
          <CircleCheck />
          <h2>
            {me.name}, your share is {money(mine?.amount ?? 0)}
          </h2>
          {receipt.packs
            .filter((pack) => pack.label.startsWith(me.name + " · "))
            .map((pack) => (
              <p key={pack.label}>
                <strong>{pack.label}</strong>
                <br />
                {pack.items}
              </p>
            ))}
          <small>Order #{receipt.id.slice(0, 8).toUpperCase()}</small>
          <Link href="/party">
            Start a new party <ArrowRight />
          </Link>
        </div>
        <ReceiptDetails receipt={receipt} />
      </div>
    </>
  );
}

export function PartyView({ restaurant, invite }: { restaurant?: string; invite?: string }) {
  return (
    <div className={styles.party}>
      <PartyScreen key={invite ?? restaurant} restaurant={restaurant} invite={invite} />
    </div>
  );
}

function PartyScreen({ restaurant, invite }: { restaurant?: string; invite?: string }) {
  const { room, me, change, error, offline, pending, now, resume, invitation, clear, retry } =
    useParty(invite);
  const [panel, show] = useState<Panel>(null);
  const { cart } = useShop();
  const close = () => {
    show(null);
    clear();
  };
  const select = (next: Panel) => {
    clear();
    show(next);
  };
  if (!room || !me) {
    if (invitation?.closed)
      return (
        <>
          <h2>Ordering has closed</h2>
          <Link href="/party">Start a new party</Link>
        </>
      );
    if (invite && !invitation)
      return (
        <div className={styles.ticket} role="status">
          {error || offline ? (
            <>
              <p>{error || "The connection dropped."}</p>
              <button onClick={retry}>Retry</button>
              <Link href="/party">Start a new party</Link>
            </>
          ) : (
            <p>Opening the party…</p>
          )}
        </div>
      );
    const vendor =
      invitation?.vendor ??
      restaurants.find((r) => r.name === restaurant || r.slug === restaurant)?.name ??
      restaurants[0].name;
    return (
      <Lobby
        key={vendor}
        vendor={vendor}
        invited={!!invitation}
        gate={invitation?.gate ?? cart.gate}
        resume={resume}
        pending={pending}
        change={change}
        error={error}
      />
    );
  }
  const { party } = room;
  if (party.receipt) return <Receipt party={party} me={me} />;
  const host = party.host === me.id;
  const bill = partyBill(party);
  const mine = bill.shares.find((s) => s.id === me.id)!;
  const count = party.members.filter((m) => m.ready).length;
  const remaining = Math.ceil((party.deadline - now) / 60000);
  const closed = remaining <= 0;
  const unavailable = closed || pending || offline;
  const waiting =
    count !== party.members.length || bill.shares.some((s) => s.over) || !bill.route || !!bill.route.reason;
  const deadline = new Date(party.deadline).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <>
      <Hero title={party.members.find((m) => m.id === party.host)?.name + "’s party"}>
        <p>
          <Clock3 /> {closed ? "Ordering paused" : `${remaining} min left · ${deadline} IST`}
        </p>
        <button disabled={closed} onClick={() => select("invite")}>
          <UserRoundPlus />
          Invite friends <QrCode />
        </button>
      </Hero>
      {offline && (
        <p className={styles.error} role="status">
          Reconnecting… Changes are paused.
        </p>
      )}
      {!panel && error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.between}>
        <button onClick={() => select("profile")} disabled={unavailable}>
          <SlidersHorizontal />
          My preferences · {me.diet}
          {me.budget !== null && ` · ${money(me.budget)}`}
        </button>
        {host ? (
          <button disabled={pending} onClick={() => void change({ action: "extend", duration: 30 })}>
            Reset to 30 min
          </button>
        ) : (
          <button onClick={() => select("leave")}>Leave party</button>
        )}
      </div>
      <div className={styles.grid}>
        <a href="#party-summary" className={styles.jump}>
          <UsersRound />
          Shared order · {money(bill.total)}
          <ArrowRight />
        </a>
        <Menu party={party} member={me} now={now} pending={unavailable} change={change} select={select} />
        <aside id="party-summary" className={styles.ticket}>
          <div className={styles.between}>
            <h2>Shared order</h2>
            <strong aria-live="polite">
              {count}/{party.members.length} ready
            </strong>
          </div>
          {party.members.map((m, i) => {
            const share = bill.shares[i];
            const lines = party.lines.filter((line) => line.member === m.id);
            return (
              <div className={styles.member} key={m.id}>
                <div className={styles.between}>
                  <span className={styles.avatar} data-live={now - m.seen < 25000}>
                    {m.name[0]}
                  </span>
                  <div>
                    <strong>
                      {m.name}
                      {me.id === m.id ? " (you)" : ""}
                    </strong>
                    <small>
                      {m.id === party.host ? "Host · " : ""}
                      {now - m.seen < 25000 ? "Online" : "Away"} · {m.ready ? "Ready" : "Choosing"}
                    </small>
                  </div>
                  <strong>{money(share.amount)}</strong>
                  {host && m.id !== me.id && (
                    <button onClick={() => select({ remove: m })} aria-label={"Remove " + m.name}>
                      <X />
                    </button>
                  )}
                </div>
                {lines.map((line) => (
                  <div key={line.id} className={styles.between}>
                    <div>
                      {line.quantity} × {partyDish(line.dish).name} · {money(lineTotal(line))}
                      <small>
                        {line.prep}
                        {line.note && " · " + line.note}
                      </small>
                    </div>
                    {m.id === me.id && (
                      <button
                        disabled={unavailable}
                        aria-label={"Remove " + partyDish(line.dish).name}
                        onClick={() => void change({ action: "remove", lineId: line.id })}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </div>
                ))}
                {m.id === party.host &&
                  groceryItems(party.grocery).map((p) => (
                    <p key={p.id}>
                      {p.quantity} × {p.name} · {money(p.price * p.quantity)}
                    </p>
                  ))}
                {share.amount > 0 && <small>Includes {money(share.fee)} delivery</small>}
                {share.over && <p className={styles.error}>Over budget</p>}
              </div>
            );
          })}
          {bill.options.length > 0 && (
            <>
              <h3>Delivery to {gates[party.gate ?? 0].name}</h3>
              {bill.options.map((item, index) => (
                <button
                  key={item.mode}
                  disabled={unavailable || !host || !!item.reason}
                  aria-pressed={index === party.mode}
                  onClick={() => void change({ action: "delivery", mode: index })}
                >
                  {item.mode} · {item.reason || `${item.minutes} min · ${money(item.fee)}`}
                </button>
              ))}
              {bill.route && <small>{bill.route.sequence.join(" → ")} · Estimated times</small>}
            </>
          )}
          <div className={styles.between}>
            <strong>Total · incl. {money(bill.fees)} delivery</strong>
            <strong>{money(bill.total)}</strong>
          </div>
          <small>Delivery is split in proportion to purchases. Your share updates as others order.</small>
          <button
            className={me.ready ? "" : styles.cta}
            disabled={unavailable || !mine.subtotal || (!me.ready && mine.over)}
            onClick={() => void change({ action: "ready", ready: !me.ready })}
          >
            <Check />
            {me.ready ? "Undo ready" : "Mark ready"} · {money(mine.amount)}
          </button>
          {host && (
            <button
              className={me.ready ? styles.cta : ""}
              disabled={unavailable || waiting}
              onClick={() => select("checkout")}
            >
              Review group order
            </button>
          )}
        </aside>
      </div>
      {panel && (
        <Sheet
          title={
            panel === "profile"
              ? "My preferences"
              : panel === "invite"
                ? "Invite friends"
                : panel === "checkout"
                  ? "Review group order"
                  : panel === "leave"
                    ? "Leave party?"
                    : "remove" in panel
                      ? "Remove " + panel.remove.name + "?"
                      : panel.name
          }
          error={error}
          close={close}
        >
          {panel === "profile" ? (
            <Preferences member={me} change={change} pending={unavailable} close={close} />
          ) : panel === "invite" ? (
            <Invite id={party.id} />
          ) : panel === "checkout" ? (
            <>
              <p>
                {bill.route?.mode} · {gates[party.gate ?? 0].name}
              </p>
              {bill.shares.map((s) => (
                <p key={s.id}>
                  {s.name} · {money(s.amount)}
                </p>
              ))}
              <p>Delivery included · {money(bill.fees)}</p>
              <button
                className={styles.cta}
                disabled={unavailable || waiting}
                onClick={() => void change({ action: "checkout" })}
              >
                <PartyPopper />
                Confirm demo payment · {money(bill.total)}
              </button>
            </>
          ) : panel === "leave" || "remove" in panel ? (
            <>
              <p>The participant’s items will be removed and delivery shares recalculated.</p>
              <button
                disabled={pending}
                className={styles.cta}
                onClick={async () => {
                  if (
                    await change(
                      panel === "leave" ? { action: "leave" } : { action: "kick", member: panel.remove.id },
                    )
                  )
                    close();
                }}
              >
                Confirm
              </button>
            </>
          ) : (
            <Customize dish={panel} member={me} change={change} pending={unavailable} close={close} />
          )}
        </Sheet>
      )}
    </>
  );
}
