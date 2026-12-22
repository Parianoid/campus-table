"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BadgePercent, BookOpen, Briefcase, CalendarCheck, Check, Clock3, Coffee, MapPin, Motorbike, Package, PartyPopper, Plus, UsersRound, Utensils } from "lucide-react";
import { Price, Sheet } from "@/components/shop/ui";
import styles from "./drops.module.css";

type OccasionKey = "tonight" | "exam" | "placement" | "fest";

interface Occasion {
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
  return n < 1 ? 40 : Math.min(40, Math.max(8, Math.round(200 / (n + 3))));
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


const icons = { tonight: Utensils, exam: BookOpen, placement: Briefcase, fest: PartyPopper };
const money = (n: number) => "₹" + n;

function DeliveryDrop({ active }: { active: boolean }) {
  const [key, setKey] = useState<OccasionKey>("tonight");
  const [students, setStudents] = useState<Student[]>(() => seedStudents("tonight"));
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");
  const [closed, setClosed] = useState(false);
  const [summary, setSummary] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const timers = useRef<number[]>([]);
  const idRef = useRef(1000);
  const occ = OCCASIONS[key];
  const n = students.length;
  const fee = feeFor(n);
  const margin = marginFor(n);
  const saved = (40 - fee) * n;

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  function stopSimulation() {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    setSimulating(false);
  }
  function switchOccasion(k: OccasionKey) {
    stopSimulation();
    setKey(k);
    setStudents(seedStudents(k));
    setClosed(false);
    setSummary(false);
    setMessage("");
    setDraft("");
  }
  function addOne(order: string) {
    if (closed) return;
    const id = ++idRef.current;
    const name = NAMES[(id - 1001) % NAMES.length];
    setStudents((s) => [...s, { id, name, order }]);
    setMessage(name + " joined the drop · " + order);
  }
  function simulate() {
    if (closed || simulating) return;
    setSimulating(true);
    for (let i = 1; i <= 10; i += 1) {
      timers.current.push(window.setTimeout(() => {
        addOne(occ.samples[(i - 1) % occ.samples.length]);
        if (i === 10) {
          timers.current = [];
          setSimulating(false);
        }
      }, i * 180));
    }
  }

  return (
    <div hidden={!active} className={styles.tabContent}>
      <section className={styles.section}>
        <div className="spread"><h2>Choose a delivery window</h2><span className="muted">Campus occasions</span></div>
        <div className={styles.occasions}>
          {(Object.keys(OCCASIONS) as OccasionKey[]).map((k) => {
            const Icon = icons[k];
            return <button key={k} type="button" className={"choice " + styles.occasion} aria-pressed={k === key} onClick={() => switchOccasion(k)}>
              <span className={styles.iconTile}><Icon size={23}/></span>
              <span><strong>{OCCASIONS[k].name}</strong><small>{OCCASIONS[k].title}</small></span>
              {k === key && <Check size={18} className="action"/>}
            </button>;
          })}
        </div>
      </section>
      <div className={styles.grid}>
        <section className={"panel " + styles.window}>
          <div className={styles.detailHead}>
            <div><span className={styles.status}><span className={closed ? styles.closedDot : styles.liveDot}/>{closed ? "Window closed" : "Open for orders"}</span><h2>{occ.title}</h2><p className={styles.location}><MapPin size={16}/>{occ.drop}</p></div>
            <div className={styles.participantCount}><UsersRound size={20}/><strong key={n} className="pop">{n}</strong><small>students</small></div>
          </div>
          <div className={styles.route} aria-label="Students share one delivery to campus">
            <span className={styles.routeNode}><UsersRound size={22}/><small>Students</small></span>
            <span className={styles.routeTrack}><i className={closed ? styles.routeFinished : styles.routeMotion}/></span>
            <span className={styles.routeNode}><Motorbike size={24}/><small>One rider</small></span>
            <span className={styles.routeTrack}><i className={closed ? styles.routeFinished : styles.routeMotion}/></span>
            <span className={styles.routeNode}><MapPin size={23}/><small>Campus</small></span>
          </div>
          <p className={styles.notice}><Clock3 size={18}/><span>{occ.trigger}</span></p>
          {occ.offer && <p className={styles.offer}><BadgePercent size={20}/><span>{occ.offer}</span></p>}
          <div className="spread"><h3>Who’s joining</h3><small className="muted">Latest {Math.min(14,n)} of {n}</small></div>
          <div className={styles.students}>
            {students.slice(-14).map((s) => <div className={styles.student} key={s.id}><span className={styles.avatar}>{s.name[0]}</span><div><b>{s.name}</b><small>{s.order}</small></div></div>)}
          </div>
          {!closed ? <>
            <form className={styles.orderForm} onSubmit={(e) => { e.preventDefault(); addOne(draft.trim() || occ.usual); setDraft(""); }}>
              <label htmlFor="drop-order">Add your order</label>
              <div className={styles.inputRow}><input id="drop-order" value={draft} maxLength={100} placeholder={occ.usual} onChange={(e) => setDraft(e.target.value)}/><button className="cta" type="submit"><Plus size={18}/> Add</button></div>
            </form>
            <div className={styles.actions}><button className="chip" onClick={() => addOne(occ.usual)}>My usual</button><button className="chip" disabled={simulating} onClick={simulate}><UsersRound size={16}/>{simulating ? "Students joining…" : "Simulate 10 students"}</button></div>
            <p className={styles.feedback} role="status">{message || "Orders added here are simulated."}</p>
          </> : <div className={styles.notice}><Check size={19}/> This demo window is closed. Choose another occasion to restart.</div>}
        </section>
        <aside className={"panel " + styles.economics}>
          <h2>Delivery estimate</h2><p>Share the delivery fee with other students.</p>
          <div className={styles.priceHero}><small>Per student</small><strong><Price n={fee * 100}/></strong><span className="good">{money(40-fee)} less than solo delivery</span></div>
          <div className={styles.progress} role="progressbar" aria-label="Fee compared with solo delivery" aria-valuenow={fee} aria-valuemin={0} aria-valuemax={40}><span style={{width: (fee/40*100)+"%"}}/></div>
          <dl className={styles.breakdown}><div><dt>Solo delivery</dt><dd>₹40</dd></div><div><dt>Students in this window</dt><dd>{n}</dd></div><div><dt>Total student savings</dt><dd className="good"><Price n={saved*100}/></dd></div><div><dt>Estimated margin / order</dt><dd>{money(margin)}</dd></div></dl>
          <button className="cta" onClick={() => { stopSimulation(); setClosed(true); setSummary(true); }}>{closed ? "View batch summary" : "Close window & batch"}<ArrowRight size={18}/></button>
          <p className={styles.fine}>Illustrative pricing and routing. No payment or real order is created.</p>
        </aside>
      </div>
      {summary && <Sheet title="Delivery batch summary" close={() => setSummary(false)}>
        <div className={styles.confirm}><span className={styles.iconTile}><Package size={28}/></span><h2>One drop, {n} orders</h2><p>{occ.drop}</p></div>
        <dl className={styles.breakdown}><div><dt>Delivery per student</dt><dd>{money(fee)}</dd></div><div><dt>Total student savings</dt><dd>{money(saved)}</dd></div><div><dt>Illustrative rider runs</dt><dd>1</dd></div></dl>
        <p>This is a simulated batch, not a real order.</p><button className="cta" onClick={() => switchOccasion(key)}>Run another window</button>
      </Sheet>}
    </div>
  );
}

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


function DineoutHours({active}: {active: boolean}) {
  const [idx,setIdx] = useState(4);
  const [mode,setMode] = useState<Mode>("hang");
  const [group,setGroup] = useState(6);
  const [booked,setBooked] = useState(false);
  const o = OCC[idx], h = HOURS[idx], t = tierFor(o);
  const isHang = mode === "hang";
  const seats = isHang ? group : 1;
  const price = t.peak || !t.key ? 0 : PRICE[mode][t.key];
  const full = PRICE[mode].full, rev = price * seats;
  return <div hidden={!active} className={styles.tabContent}>
    <section className={styles.section}>
      <div className="spread"><h2>Find your off-peak hour</h2><Link href="/dineout" className="action">Explore Dineout <ArrowRight size={16}/></Link></div>
      <div className={"panel " + styles.chartPanel}>
        <div className="spread"><div><h3>Estimated café occupancy</h3><p>Select a time to see student pricing.</p></div><span className={styles.status}><Clock3 size={15}/> Today</span></div>
        <div className={styles.chart}>
          {HOURS.map((hr,i) => <button key={hr} className={styles.bar} aria-label={hourLabel(hr)+", "+OCC[i]+"% occupied"} aria-pressed={idx===i} onClick={() => setIdx(i)}>
            <span className={styles.barSpace}><span className={styles.barValue}>{OCC[i]}%</span><span className={styles.barFill} data-peak={OCC[i]>60} style={{height: OCC[i]+"%"}}/></span><span className={styles.barLabel}>{hr===12 ? "12p" : (hr%12)+"p"}</span>
          </button>)}
        </div>
        <div className={styles.legend}><span><i/> Student rate available</span><span><i/> Peak · full price</span></div>
      </div>
    </section>
    <div className={styles.grid}>
      <section className={"panel " + styles.window}>
        <div className={styles.detailHead}><div><h2>Chaayos · MPSTME gate</h2><p className={styles.location}><Clock3 size={16}/>{hourLabel(h)} · illustrative availability</p></div><span className={styles.iconTile}><Coffee size={25}/></span></div>
        <div className={styles.modeRow}><button className="chip" aria-pressed={isHang} onClick={() => setMode("hang")}><UsersRound size={17}/> Hang out</button><button className="chip" aria-pressed={!isHang} onClick={() => setMode("study")}><BookOpen size={17}/> Study pass</button></div>
        <div className={styles.occupancy}><div className="spread"><b>{o}% occupied</b><span className={t.peak?"muted":"good"}>{t.peak ? "Peak hours" : t.label}</span></div><div className={styles.progress}><span data-peak={t.peak} style={{width:o+"%"}}/></div></div>
        {isHang ? <label className={styles.groupLabel}>Group size <strong>{group} people</strong><input aria-label="Group size" type="range" min={2} max={10} value={group} onChange={(e) => setGroup(Number(e.target.value))}/></label> : <p className={styles.notice}><BookOpen size={18}/> One seat for a two-hour study pass.</p>}
        <div className={styles.crew}>{NAMES.slice(0,seats).map(nm => <span key={nm} className={styles.avatar}>{nm[0]}</span>)}</div>
        {t.peak ? <p className={styles.notice}>Student rates are unavailable during peak hours.</p> : <div className={styles.offer}><BadgePercent size={20}/><span>Save {money(full-price)} per {isHang?"person":"pass"} in this window.</span></div>}
      </section>
      <aside className={"panel " + styles.economics}><h2>{isHang?"Student table":"Study pass"}</h2><p>{hourLabel(h)} · {seats} {seats===1?"seat":"seats"}</p>
        <div className={styles.priceHero}><small>{isHang?"Per person":"Two-hour pass"}</small>{t.peak ? <strong>—</strong> : <><strong><Price n={price*100}/></strong><span className="good">Regular rate <s>{money(full)}</s></span></>}</div>
        <dl className={styles.breakdown}><div><dt>Student rate</dt><dd>{t.peak?"Unavailable":money(price)}</dd></div><div><dt>Seats</dt><dd>{seats}</dd></div><div><dt>Estimated venue revenue</dt><dd>{money(rev)}</dd></div></dl>
        <button className="cta" disabled={t.peak} onClick={() => setBooked(true)}>{t.peak?"No student rate at peak":isHang?"Book student table":"Get study pass"}<ArrowRight size={18}/></button>
        <p className={styles.fine}>Sample occupancy and rates. No actual reservation is created.</p>
      </aside>
    </div>
    {booked && <Sheet title={isHang?"Student table · demo":"Study pass · demo"} close={() => setBooked(false)}>
      <div className={styles.confirm}><span className={styles.iconTile}><CalendarCheck size={27}/></span><h2>{isHang?"Table request simulated":"Study pass simulated"}</h2><p>Chaayos · MPSTME gate</p></div>
      <dl className={styles.breakdown}><div><dt>Time</dt><dd>{hourLabel(h)}</dd></div><div><dt>Seats</dt><dd>{seats}</dd></div><div><dt>Per person</dt><dd>{money(price)}</dd></div><div><dt>Total</dt><dd>{money(rev)}</dd></div></dl><p>No real table has been reserved.</p><button className="cta" onClick={() => setBooked(false)}>Done</button>
    </Sheet>}
  </div>;
}

export default function CampusDropsPage() {
  const [tab,setTab] = useState<"delivery"|"dineout">("delivery");
  return <div className={"shop " + styles.page}>
    <header className={styles.hero}>
      <Image src="/food/feast.webp" width={810} height={540} alt="Campus food spread" priority/>
      <div className={styles.heroContent}><span className={styles.heroKicker}><Motorbike size={19}/> Campus Drops</span><h1>Order together.<br/>Spend less.</h1><p>Share a delivery with your campus crew, or grab a table when cafés are quiet.</p><button className="cta light" onClick={() => document.getElementById("drop-options")?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}>Explore campus drops <ArrowRight size={18}/></button></div>
    </header>
    <div id="drop-options" className={styles.switcher} aria-label="Drop type">
      <button className={"choice " + styles.switch} aria-pressed={tab==="delivery"} onClick={() => setTab("delivery")}><span className={styles.iconTile}><Motorbike size={24}/></span><span><strong>Delivery drop</strong><small>One rider, shared delivery fee</small></span><ArrowRight size={18}/></button>
      <button className={"choice " + styles.switch} aria-pressed={tab==="dineout"} onClick={() => setTab("dineout")}><span className={styles.iconTile}><Utensils size={24}/></span><span><strong>Dineout hours</strong><small>Student tables and study passes</small></span><ArrowRight size={18}/></button>
    </div>
    <DeliveryDrop active={tab==="delivery"}/><DineoutHours active={tab==="dineout"}/>
    <p className={styles.fine}>Campus Table competition demo · All orders, prices, participants and occupancy are illustrative. Not affiliated with Swiggy.</p>
  </div>;
}
