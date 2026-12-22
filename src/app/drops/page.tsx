"use client";

/**
 * Campus Drops — additive demand-aggregation module for Campus Table.
 * New route at /drops. Does not import or modify any existing feature.
 * Two tabs:
 *   1. Delivery drop  — mess/occasion-triggered batched delivery window (fee collapses as the floor joins).
 *   2. Dineout hours  — off-peak student tables (sell idle seats, never peak ones).
 * All numbers are illustrative; replace with pilot data.
 */

import { useRef, useState } from "react";
import styles from "./drops.module.css";

const GOOD = "var(--green)";
const GREY = "#c7c9d1";

/* ============================================================
   Tab 1 — Delivery drop
   ============================================================ */

type OccasionKey = "tonight" | "exam" | "placement" | "fest";

interface Occasion {
  emoji: string;
  name: string;
  trigger: string;
  title: string;
  drop: string;
  seed: number;
  usual: string;
  offer: string | null;
  samples: string[];
}

const OCCASIONS: Record<OccasionKey, Occasion> = {
  tonight: {
    emoji: "🍛",
    name: "Tonight",
    trigger: "Tonight’s mess: Dal Fry — 3rd time this week",
    title: "9:00 PM dinner drop",
    drop: "Hostel 7 — Main Gate",
    seed: 3,
    usual: "Paneer roll + cold coffee",
    offer: null,
    samples: ["Paneer roll", "Chicken biryani", "Veg thali", "Maggi", "Cold coffee"],
  },
  exam: {
    emoji: "📚",
    name: "Exam season",
    trigger: "Finals week — 2 AM is the new dinner",
    title: "2:00 AM study-fuel drop",
    drop: "Library Block + Hostel 7",
    seed: 6,
    usual: "Maggi + free filter coffee",
    offer:
      "Exam fuel: Red Bull ₹60 (₹30 off) · filter coffee FREE with any order. A one-week, occasion-only hook funded by the batch margin — not a blanket discount.",
    samples: ["Maggi + coffee", "Red Bull", "Sandwich", "Samosa", "Cold coffee"],
  },
  placement: {
    emoji: "👔",
    name: "Placement",
    trigger: "Placement week — Day-1 interviews at 9 AM",
    title: "8:00 AM interview-morning drop",
    drop: "Placement Cell",
    seed: 5,
    usual: "Filter coffee + poha",
    offer:
      "Interview combo: coffee + quick breakfast, subsidised on the morning drop. One high-intent window a year.",
    samples: ["Filter coffee + poha", "Idli-vada", "Egg sandwich", "Banana shake", "Masala chai"],
  },
  fest: {
    emoji: "🎉",
    name: "Fest",
    trigger: "Spring Fest is live — feed the crew",
    title: "Rolling 30-min squad drops",
    drop: "Fest Ground — Food Zone",
    seed: 9,
    usual: "Burger + fries + coke",
    offer: "Squad packs for groups of 6+ — one drop to the fest gate.",
    samples: ["Burger + fries", "Pizza slice", "Nachos", "Cold drink", "Momos"],
  },
};

const NAMES = [
  "Aarav", "Diya", "Rohan", "Ananya", "Kabir", "Isha", "Arjun", "Sneha", "Vivek",
  "Priya", "Karan", "Meera", "Dev", "Tara", "Nikhil", "Zoya", "Aman", "Ria",
];

interface Student {
  id: number;
  name: string;
  order: string;
}

function feeFor(n: number): number {
  return n < 1 ? 40 : Math.max(8, Math.round(200 / (n + 3)));
}
function riderCostFor(n: number): number {
  return n < 1 ? 95 : Math.max(4, Math.round(130 / n));
}
function marginFor(n: number): number {
  return 30 + feeFor(n) - riderCostFor(n);
}

function seedStudents(key: OccasionKey): Student[] {
  const o = OCCASIONS[key];
  const out: Student[] = [];
  for (let i = 0; i < o.seed; i += 1) {
    out.push({ id: i + 1, name: NAMES[i % NAMES.length], order: o.samples[i % o.samples.length] });
  }
  return out;
}

function DeliveryDrop() {
  const [key, setKey] = useState<OccasionKey>("tonight");
  const [students, setStudents] = useState<Student[]>(() => seedStudents("tonight"));
  const [draft, setDraft] = useState("");
  const [log, setLog] = useState("agent idle — type an order, or tap “My usual”.");
  const [closed, setClosed] = useState(false);
  const idRef = useRef(1000);

  const occ = OCCASIONS[key];
  const n = students.length;
  const fee = feeFor(n);
  const margin = marginFor(n);
  const saved = (40 - fee) * n;

  function switchOccasion(k: OccasionKey) {
    setKey(k);
    setStudents(seedStudents(k));
    setClosed(false);
    setLog("agent idle — type an order, or tap “My usual”.");
  }

  function addOne(order: string) {
    const nm = NAMES[Math.floor(Math.random() * NAMES.length)];
    idRef.current += 1;
    const id = idRef.current;
    setStudents((s) => [...s, { id, name: nm, order }]);
    setLog(`agent · ${nm}: search_restaurants → menu → cart (${order}) → place_food_order → added to ${occ.title}`);
  }

  function handleAdd() {
    addOne(draft.trim() || occ.usual);
    setDraft("");
  }

  function simulate() {
    for (let i = 1; i <= 10; i += 1) {
      window.setTimeout(() => {
        addOne(occ.samples[Math.floor(Math.random() * occ.samples.length)]);
      }, i * 150);
    }
  }

  let marginBg = "#fdecea";
  let marginFg = "#a92c21";
  if (margin >= 20) {
    marginBg = "#e7f5ec";
    marginFg = "var(--green)";
  } else if (margin >= 0) {
    marginBg = "var(--peach)";
    marginFg = "var(--action)";
  }

  return (
    <div className={styles.grid}>
      <div className={styles.card}>
        <div className={styles.trigger}>{occ.emoji} {occ.trigger}</div>

        <div className={styles.tabsRow} style={{ margin: "0 0 14px" }}>
          {(Object.keys(OCCASIONS) as OccasionKey[]).map((k) => (
            <button
              key={k}
              className={`${styles.tab} ${k === key ? styles.tabActive : ""}`}
              onClick={() => switchOccasion(k)}
            >
              {OCCASIONS[k].emoji} {OCCASIONS[k].name}
            </button>
          ))}
        </div>

        <div className={styles.winHead}>
          <div>
            <h3 className={styles.winTitle}>{occ.title}</h3>
            <div className={styles.drop}>Drop point: {occ.drop}</div>
          </div>
          <div className={styles.drop}>In the window: <b>{n}</b></div>
        </div>

        {occ.offer ? <div className={styles.offer}>⚡ {occ.offer}</div> : null}

        <div className={styles.students}>
          {students.slice(-14).map((s) => (
            <span className={styles.chip} key={s.id}>
              <span className={styles.chipAv}>{s.name.charAt(0)}</span>
              {s.name} <span className={styles.chipOrd}>· {s.order}</span>
            </span>
          ))}
        </div>

        <div className={styles.agentBar}>
          <input
            className={styles.input}
            value={draft}
            placeholder={`Tell your agent… e.g. “${occ.usual}”`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleAdd(); }}
          />
          <button className={`${styles.btn} ${styles.btnPri}`} onClick={handleAdd}>Add to drop</button>
          <button className={`${styles.btn} ${styles.btnGhost}`} onClick={() => addOne(occ.usual)}>My usual</button>
        </div>
        <div className={styles.agentLog}>{log}</div>
        <button className={`${styles.btn} ${styles.btnGhost} ${styles.btnWide}`} onClick={simulate}>
          ▶ Simulate the floor joining
        </button>
        <button className={`${styles.btn} ${styles.btnPri} ${styles.btnWide}`} onClick={() => setClosed(true)}>
          Close window &amp; batch the drop
        </button>
      </div>

      <div className={styles.card}>
        <div className={styles.winHead}>
          <h3 className={styles.h2}>Live economics</h3>
          <span className={styles.disclaimer}>illustrative</span>
        </div>
        <div className={styles.feeWrap}>
          <div className={styles.feeLabel}>Your delivery fee</div>
          <div className={styles.feeBig}>₹{fee}</div>
        </div>
        <div className={styles.bartrack}>
          <div className={styles.barfill} style={{ width: `${Math.max(8, Math.min(100, (fee / 40) * 100))}%` }} />
        </div>
        <div className={styles.vs}>
          <div className={styles.box}>
            <div className={styles.boxT}>Order alone</div>
            <div className={styles.boxV} style={{ color: "var(--muted)" }}>₹40</div>
          </div>
          <div className={styles.box}>
            <div className={styles.boxT}>In this drop</div>
            <div className={styles.boxV} style={{ color: "var(--action)" }}>₹{fee}</div>
          </div>
        </div>
        <div className={styles.marginRow}>
          <span>Swiggy margin / order</span>
          <span className={styles.mpill} style={{ background: marginBg, color: marginFg }}>
            {margin >= 0 ? "+₹" : "−₹"}{Math.abs(margin)}
          </span>
        </div>
        <div className={styles.foot}>
          <b>Under the hood (real Swiggy MCP):</b> each order runs{" "}
          <span className={styles.code}>search_restaurants → menu → cart → place_food_order</span> on its own session.
          The batched-drop routing is the one primitive Swiggy would add. Figures illustrative.
        </div>
      </div>

      {closed ? (
        <div className={styles.overlay}>
          <div className={styles.modal}>
            <div className={styles.modalBig}>📦</div>
            <h3 className={styles.modalTitle}>Window closed — one drop, {n} orders</h3>
            <div className={styles.rows}>
              <div className={styles.rowItem}><span>Students in the drop</span><b>{n}</b></div>
              <div className={styles.rowItem}><span>Per-head fee (vs ₹40 solo)</span><b>₹{fee}</b></div>
              <div className={styles.rowItem}><span>Total saved by the floor</span><b>₹{saved}</b></div>
              <div className={styles.rowItem}><span>Swiggy margin / order</span><b>₹{margin}</b></div>
              <div className={styles.rowItem}><span>Rider runs to campus</span><b>1</b></div>
            </div>
            <p className={styles.modalP}>Same food. Lower fee for students, higher margin for Swiggy. No discount funded.</p>
            <button className={`${styles.btn} ${styles.btnPri} ${styles.btnWide}`} onClick={() => switchOccasion(key)}>
              Run another window
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ============================================================
   Tab 2 — Dineout hours
   ============================================================ */

const HOURS = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
const OCC = [40, 55, 35, 20, 18, 25, 45, 75, 95, 90, 70];

type Mode = "hang" | "study";
type TierKey = "dead" | "quiet" | "filling";

interface Tier {
  peak: boolean;
  key?: TierKey;
  label?: string;
}

const PRICE: Record<Mode, Record<TierKey | "full", number>> = {
  hang: { dead: 99, quiet: 149, filling: 199, full: 250 },
  study: { dead: 79, quiet: 99, filling: 129, full: 200 },
};

function tierFor(o: number): Tier {
  if (o > 60) return { peak: true };
  if (o <= 22) return { peak: false, key: "dead", label: "Dead hour — deepest rate" };
  if (o <= 40) return { peak: false, key: "quiet", label: "Quiet — great rate" };
  return { peak: false, key: "filling", label: "Filling — limited rate" };
}
function hourLabel(h: number): string {
  const ap = h < 12 ? "AM" : "PM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:00 ${ap}`;
}
function shortHr(h: number): string {
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}${h < 12 ? "a" : "p"}`;
}

function DineoutHours() {
  const [idx, setIdx] = useState(4);
  const [mode, setMode] = useState<Mode>("hang");
  const [group, setGroup] = useState(6);
  const [booked, setBooked] = useState(false);

  const o = OCC[idx];
  const h = HOURS[idx];
  const t = tierFor(o);
  const isHang = mode === "hang";
  const seats = isHang ? group : 1;
  const price = t.peak || !t.key ? 0 : PRICE[mode][t.key];
  const full = PRICE[mode].full;
  const rev = price * seats;
  const max = Math.max(...OCC);
  const avatarCount = Math.min(group, 8);

  return (
    <div className={styles.grid}>
      <div className={styles.card}>
        <h3 className={styles.h2}>Pick your hour</h3>
        <div className={styles.hint}>Tap a bar. Student rates live in the empty valleys — peak hours stay full price.</div>

        <div className={styles.chart}>
          {HOURS.map((hr, i) => {
            const peak = OCC[i] > 60;
            return (
              <button
                key={hr}
                className={`${styles.bar} ${i === idx ? styles.barSel : ""}`}
                onClick={() => { setIdx(i); setBooked(false); }}
              >
                <span className={styles.fill} style={{ height: `${(OCC[i] / max) * 100}%`, background: peak ? GREY : GOOD }} />
                <span className={styles.barHr}>{shortHr(hr)}</span>
              </button>
            );
          })}
        </div>
        <div className={styles.legend}>
          <span className={styles.legendItem}><i className={styles.dot} style={{ background: GOOD }} /> student rate available</span>
          <span className={styles.legendItem}><i className={styles.dot} style={{ background: GREY }} /> peak — no student rate</span>
        </div>

        <div className={styles.tabsRow} style={{ margin: "14px 0 0" }}>
          <button className={`${styles.tab} ${isHang ? styles.tabActive : ""}`} onClick={() => setMode("hang")}>☕ Hang out / occasion</button>
          <button className={`${styles.tab} ${!isHang ? styles.tabActive : ""}`} onClick={() => setMode("study")}>📖 Study pass</button>
        </div>

        <div className={styles.resto}>
          <div className={styles.rtop}>
            <div>
              <div className={styles.rname}>Chaayos · MPSTME gate</div>
              <div className={styles.slot}>Today · {hourLabel(h)}</div>
            </div>
            <div className={styles.tierLabel} style={{ color: t.peak ? "var(--muted)" : GOOD }}>
              {t.peak ? "Peak — full price" : t.label}
            </div>
          </div>
          <div className={styles.occrow}>
            <span>{o}% full</span>
            <div className={styles.occtrack}>
              <div className={styles.occfill} style={{ width: `${o}%`, background: t.peak ? GREY : GOOD }} />
            </div>
          </div>
          <div className={styles.price}>
            {t.peak ? (
              <span className={styles.priceBig}>—</span>
            ) : (
              <>
                <span className={styles.priceBig}>₹{price}</span>
                <span className={styles.per}>/ {isHang ? "head" : "2-hr pass"}</span>
                <span className={styles.strike}>₹{full}</span>
              </>
            )}
          </div>

          {isHang ? (
            <>
              <div className={styles.groupCtl}>
                <span>Your crew: <b>{group}</b></span>
                <input className={styles.range} type="range" min={2} max={10} value={group} onChange={(e) => setGroup(Number(e.target.value))} />
              </div>
              <div className={styles.avatars}>
                {NAMES.slice(0, avatarCount).map((nm) => <span className={styles.av} key={nm}>{nm.charAt(0)}</span>)}
                {group > 8 ? <span className={`${styles.av} ${styles.avMore}`}>+{group - 8}</span> : null}
              </div>
            </>
          ) : null}

          {t.peak ? (
            <button className={`${styles.btn} ${styles.btnOff} ${styles.btnWide}`} disabled>No student rate at peak</button>
          ) : (
            <button className={`${styles.btn} ${styles.btnPri} ${styles.btnWide}`} onClick={() => setBooked(true)}>
              {isHang ? "Book student table" : "Get study pass"}
            </button>
          )}
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.winHead}>
          <h3 className={styles.h2}>Who wins at this hour</h3>
          <span className={styles.disclaimer}>illustrative</span>
        </div>
        {t.peak ? (
          <div className={styles.peakWarn}>
            ⛔ Peak hour — tables sell at full price, so Campus Hours never touches them. We only fill the valleys.
            <b> That’s the cannibalisation guardrail, built in.</b>
          </div>
        ) : (
          <>
            <div className={styles.whoCard}>
              <div className={styles.whoT}>Restaurant · incremental revenue</div>
              <div className={styles.whoV} style={{ color: GOOD }}>₹{rev}</div>
              <div className={styles.whoD}>{seats} empty seat{seats > 1 ? "s" : ""} filled — 100% incremental, marginal cost ≈ 0</div>
            </div>
            <div className={styles.whoCard}>
              <div className={styles.whoT}>Student · pays</div>
              <div className={styles.whoV}>₹{price} <span className={styles.per}>/ {isHang ? "head" : "pass"}</span></div>
              <div className={styles.whoD}>a sit-down for snack money, in a free window</div>
            </div>
            <div className={styles.whoCard}>
              <div className={styles.whoT}>Swiggy · Dineout GOV created</div>
              <div className={styles.whoV}>₹{rev}</div>
              <div className={styles.whoD}>commission on revenue that was ₹0 before — grows the profitable OOH bet</div>
            </div>
          </>
        )}
        <div className={styles.foot}>
          <b>Under the hood (real Swiggy MCP):</b> availability + booking run on the{" "}
          <span className={styles.code}>Dineout</span> MCP server (<span className={styles.code}>get_availability → book_table</span>).
          Dynamic student pricing on idle capacity is the one primitive Swiggy would add.
        </div>
      </div>

      {booked ? (
        <div className={styles.overlay}>
          <div className={styles.modal}>
            <div className={styles.modalBig}>🎉</div>
            <h3 className={styles.modalTitle}>{isHang ? "Table booked" : "Study pass booked"}</h3>
            <div className={styles.rows}>
              <div className={styles.rowItem}><span>Where</span><b>Chaayos · MPSTME gate</b></div>
              <div className={styles.rowItem}><span>When</span><b>Today, {hourLabel(h)}</b></div>
              <div className={styles.rowItem}><span>{isHang ? "Crew seats" : "Seat (2-hr pass)"}</span><b>{seats}</b></div>
              <div className={styles.rowItem}><span>Each pays</span><b>₹{price}</b></div>
              <div className={styles.rowItem}><span>Restaurant earns (was empty)</span><b>+₹{rev}</b></div>
            </div>
            <p className={styles.modalP}>Empty seats, filled. Cheap for students, pure incremental revenue for the café, Dineout GOV for Swiggy.</p>
            <button className={`${styles.btn} ${styles.btnPri} ${styles.btnWide}`} onClick={() => setBooked(false)}>Done</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ============================================================
   Page
   ============================================================ */

export default function CampusDropsPage() {
  const [tab, setTab] = useState<"delivery" | "dineout">("delivery");

  return (
    <div className={styles.wrap}>
      <header className={styles.headerRow}>
        <div className={styles.brand}>
          <div className={styles.logo}>🛵</div>
          <div>
            <h1 className={styles.title}>Campus Drops</h1>
            <div className={styles.sub}>demand aggregation · sell idle capacity, not discounts · MPSTME</div>
          </div>
        </div>
        <div className={styles.disclaimer}>Concept module · illustrative · not affiliated with Swiggy</div>
      </header>

      <div className={styles.insight}>
        One wedge, two surfaces: batch scattered orders into one drop, and fill empty tables with students.
        Affordability from structure (batching, idle seats) — never a Swiggy-funded discount.
      </div>

      <div className={styles.tabsRow}>
        <button className={`${styles.tab} ${tab === "delivery" ? styles.tabActive : ""}`} onClick={() => setTab("delivery")}>
          🛵 Delivery drop
        </button>
        <button className={`${styles.tab} ${tab === "dineout" ? styles.tabActive : ""}`} onClick={() => setTab("dineout")}>
          🍽️ Dineout hours
        </button>
      </div>

      {tab === "delivery" ? <DeliveryDrop /> : <DineoutHours />}
    </div>
  );
}
