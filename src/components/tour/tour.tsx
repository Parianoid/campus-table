"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  GraduationCap,
  X,
  ArrowRight,
  ArrowLeft,
  Check,
  Lightbulb,
  Utensils,
  Sparkles,
  ConciergeBell,
  Store,
  ShoppingBasket,
  Users,
} from "lucide-react";
import "./tour.css";

type Step = {
  route: string; // screen this step belongs to
  sel?: string; // element to spotlight (first visible match); omit = centered card
  go?: string; // route to push when advancing from the previous step / via Next
  kicker: string;
  title: string;
  body: string;
  hint?: string;
};
type Flow = {
  key: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ size?: number }>;
  steps: Step[];
};

const cartTail: Step[] = [
  { route: "/cart", sel: ".coupon", go: "/cart", kicker: "Save", title: "Apply an offer", body: "Open an offer card to compare coupons and pick the best price for each restaurant.", hint: "Optional, but it usually saves a bit." },
  { route: "/cart", sel: ".choice", kicker: "Delivery", title: "Choose how it arrives", body: "Pick fastest, arrive-together, or a single rider. The fee and time update with your choice." },
  { route: "/cart", kicker: "Payment", title: "Pick a payment method", body: "Scroll to Payment and choose UPI, card or cash. Everything here is a simulated demo payment." },
  { route: "/cart", sel: ".cta", kicker: "Checkout", title: "Place your order", body: "Hit Confirm demo payment to finish. That completes the full checkout flow." },
];

const FLOWS: Flow[] = [
  {
    key: "food",
    label: "Order food",
    desc: "Delivery from a campus restaurant",
    icon: Utensils,
    steps: [
      { route: "/food", sel: "nav a[href='/food']", go: "/food", kicker: "Step 1", title: "Open Food", body: "Let's order a meal for delivery. Tap Food to see restaurants near campus." },
      { route: "/food", sel: ".add", kicker: "Browse", title: "Add a dish", body: "Scroll the menu and tap the + on any dish to drop it in your cart. Add a couple if you like." },
      { route: "/cart", sel: "nav a[href='/cart'], .floating", go: "/cart", kicker: "Cart", title: "Open your cart", body: "When you're ready, open the cart to review everything before checkout." },
      ...cartTail,
    ],
  },
  {
    key: "drops",
    label: "Campus Drop",
    desc: "Split one delivery with your floor",
    icon: Sparkles,
    steps: [
      { route: "/drops", sel: "nav a[href='/drops']", go: "/drops", kicker: "Step 1", title: "Open Campus Drops", body: "Campus Drops batches a whole floor's orders into one delivery. Tap Drops to begin." },
      { route: "/drops", sel: "[data-tour='drops-window']", kicker: "Window", title: "Choose a delivery window", body: "Pick an occasion, tonight's dinner, exam season, placement mornings or a fest. Each opens a shared drop to one gate." },
      { route: "/drops", sel: "#drop-order", kicker: "Join", title: "Add your order", body: "Type what you want and add it, or tap 'My usual'. You've joined the floor's drop." },
      { route: "/drops", sel: "[data-tour='drops-economics']", kicker: "The magic", title: "Watch the fee fall", body: "Tap 'Simulate 10 students' and watch the per-head delivery fee collapse as the floor fills. That's the batch saving, no discount needed." },
    ],
  },
  {
    key: "instamart",
    label: "Instamart",
    desc: "Groceries and essentials",
    icon: ShoppingBasket,
    steps: [
      { route: "/market", sel: "nav a[href='/market']", go: "/market", kicker: "Step 1", title: "Open Instamart", body: "Need groceries too? Tap Instamart to browse essentials you can add to the same order." },
      { route: "/market", sel: ".add", kicker: "Browse", title: "Add groceries", body: "Tap + on anything you need. Food and groceries can ride along in one delivery." },
      { route: "/cart", sel: "nav a[href='/cart'], .floating", go: "/cart", kicker: "Cart", title: "Open your cart", body: "Open the cart to review your items and head to checkout." },
      { route: "/cart", sel: ".choice", kicker: "Delivery", title: "Choose how it arrives", body: "Pick fastest, arrive-together, or a single rider." },
      { route: "/cart", kicker: "Payment", title: "Pick a payment method", body: "Scroll to Payment and choose UPI, card or cash. It's a simulated demo payment." },
      { route: "/cart", sel: ".cta", kicker: "Checkout", title: "Place your order", body: "Hit Confirm demo payment to finish, that's checkout." },
    ],
  },
  {
    key: "dineout",
    label: "Dine out",
    desc: "Book a table at a café",
    icon: ConciergeBell,
    steps: [
      { route: "/dineout", sel: "nav a[href='/dineout']", go: "/dineout", kicker: "Step 1", title: "Open Dineout", body: "Want to eat out instead? Tap Dineout to explore cafés and restaurants nearby." },
      { route: "/dineout", kicker: "Explore", title: "Explore places", body: "Scroll the places and filters. Campus Hours surfaces off-peak tables at a student price." },
      { route: "/dineout", kicker: "Choose", title: "Open a place", body: "Tap a restaurant to see its details, menu and the available student-rate slots." },
      { route: "/dineout", kicker: "Book", title: "Plan and book a table", body: "Pick a time and party size and hold the table. You can plan it together with friends." },
    ],
  },
  {
    key: "pickup",
    label: "Pickup & pass",
    desc: "Grab it between lectures",
    icon: Store,
    steps: [
      { route: "/pickup", sel: "nav a[href='/pickup']", go: "/pickup", kicker: "Step 1", title: "Open Pickup", body: "Short on time? Tap Pickup to order from the canteen and collect it yourself." },
      { route: "/pickup", kicker: "Choose", title: "Pick a canteen & dish", body: "Choose a canteen and add a dish. A meal pass can cover it if you have credits." },
      { route: "/pickup", kicker: "Reserve", title: "Reserve a slot", body: "Reserve a pickup time so the kitchen holds your order for collection." },
      { route: "/pickup", kicker: "Collect", title: "Collect with your code", body: "At the counter, staff enter your ticket code and redeem the order, that's your pickup done." },
    ],
  },
  {
    key: "party",
    label: "Party order",
    desc: "Order together for a group",
    icon: Users,
    steps: [
      { route: "/party", sel: "nav a[href='/party']", go: "/party", kicker: "Step 1", title: "Open Party", body: "Feeding a group? Tap Party to start a shared order everyone can add to." },
      { route: "/party", kicker: "Start", title: "Start a party", body: "Name your pack and pick a restaurant to order from together." },
      { route: "/party", kicker: "Invite", title: "Invite your friends", body: "Share the invite link so everyone can join the same cart." },
      { route: "/party", kicker: "Add", title: "Everyone adds their meal", body: "Each person adds a named meal, then the host reviews and submits the group order." },
    ],
  },
];

type Stage = "idle" | "choosing" | "running" | "done";
type Saved = { stage: string; flow: string; step: number };
const KEY = "ct-tour-v1";

function visible(sel: string): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(sel));
  return nodes.find((n) => n.getClientRects().length > 0) ?? nodes[0] ?? null;
}

function readSaved(): Saved | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

const noSub = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    noSub,
    () => true,
    () => false,
  );
}

export function Tour() {
  const path = usePathname();
  const router = useRouter();
  const hydrated = useHydrated();
  const [init] = useState(readSaved);
  const [stage, setStage] = useState<Stage>(
    init?.stage === "running" ? "running" : init?.stage === "done" ? "done" : "idle",
  );
  const [flowKey, setFlowKey] = useState<string>(init?.flow ?? "");
  const [step, setStep] = useState(init?.step ?? 0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const prevPath = useRef<string | null>(null);

  const flow = FLOWS.find((f) => f.key === flowKey) ?? null;
  const steps = flow?.steps ?? [];
  const total = steps.length;
  const current = steps[step];
  const finished = stage === "running" && step >= total;

  // persist progress across page loads
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ stage, flow: flowKey, step }));
    } catch {}
  }, [stage, flowKey, step]);

  // spotlight measurement (scroll / resize / async mount); scheduled async so
  // no setState runs synchronously inside the effect body
  useEffect(() => {
    if (stage !== "running") return;
    const target = current?.sel;
    const run = () => {
      if (!target) {
        setRect(null);
        return;
      }
      const el = visible(target);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setRect((prev) =>
        prev && prev.top === r.top && prev.left === r.left && prev.width === r.width && prev.height === r.height
          ? prev
          : r,
      );
    };
    const raf = requestAnimationFrame(() => {
      run();
      if (target) {
        const el = visible(target);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
    const id = window.setInterval(run, 350);
    window.addEventListener("scroll", run, true);
    window.addEventListener("resize", run);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
      window.removeEventListener("scroll", run, true);
      window.removeEventListener("resize", run);
    };
  }, [stage, step, flowKey, current]);

  // advance when the user actually navigates to the next step's screen
  useEffect(() => {
    const changed = prevPath.current !== null && prevPath.current !== path;
    prevPath.current = path;
    if (stage !== "running" || !changed) return;
    const next = steps[step + 1];
    if (next && path === next.route && current && current.route !== next.route) {
      setStep(step + 1); // eslint-disable-line react-hooks/set-state-in-effect
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  if (!hydrated) return null;

  const launch = (resume: boolean) => {
    if (resume && flow) setStage("running");
    else {
      setStage("choosing");
    }
  };
  const choose = (k: string) => {
    setFlowKey(k);
    setStep(0);
    setStage("running");
    const first = FLOWS.find((f) => f.key === k)?.steps[0];
    if (first?.go && path !== first.go) router.push(first.go);
  };
  const advance = () => {
    const next = steps[step + 1];
    if (next?.go && path !== next.go) router.push(next.go);
    setStep(step + 1);
  };
  const back = () => {
    if (step === 0) return;
    const prev = steps[step - 1];
    if (prev && path !== prev.route) router.push(prev.route);
    setStep(step - 1);
  };
  const exit = () => setStage("idle"); // keeps progress; launcher shows Resume
  const finish = () => {
    setStage("done");
    setFlowKey("");
    setStep(0);
  };

  // ---------- launcher ----------
  if (stage === "idle" || stage === "done") {
    const resumable = stage === "idle" && flow && step > 0 && step < total;
    return (
      <button className="ct-launch" onClick={() => launch(!!resumable)}>
        <span className="ct-dot">
          <GraduationCap size={13} />
        </span>
        {resumable ? (
          <>
            Resume tutorial <small>{step}/{total}</small>
          </>
        ) : (
          <>How it works</>
        )}
      </button>
    );
  }

  // ---------- order-type chooser ----------
  if (stage === "choosing") {
    return (
      <div className="ct-overlay" aria-live="polite">
        <div className="ct-backdrop" />
        <div className="ct-card ct-center" role="dialog" aria-label="Choose what to order">
          <div className="ct-top">
            <span className="ct-kicker">Guided tour</span>
            <button className="ct-x" aria-label="Close tutorial" onClick={() => setStage("idle")}>
              <X size={18} />
            </button>
          </div>
          <h3>What would you like to order?</h3>
          <p>Pick a path and I&apos;ll walk you through the whole thing, step by step, right up to checkout.</p>
          <div className="ct-choices">
            {FLOWS.map((f) => {
              const Icon = f.icon;
              return (
                <button key={f.key} className="ct-choice" onClick={() => choose(f.key)}>
                  <span className="ct-ci">
                    <Icon size={18} />
                  </span>
                  <b>{f.label}</b>
                  <small>{f.desc}</small>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ---------- completion ----------
  if (finished) {
    return (
      <div className="ct-overlay">
        <div className="ct-backdrop" />
        <div className="ct-card ct-center" role="dialog">
          <div className="ct-done-ico">
            <Check size={24} />
          </div>
          <span className="ct-count">
            <b>{total}</b>/{total} steps completed
          </span>
          <h3 style={{ marginTop: 6 }}>You&apos;re all set!</h3>
          <p>That&apos;s the full {flow?.label.toLowerCase()} flow, from choosing what to order all the way to checkout. Explore freely, or try another path.</p>
          <div className="ct-actions">
            <button className="ct-btn ghost" onClick={() => setStage("choosing")}>
              Try another
            </button>
            <span className="ct-spacer" />
            <button className="ct-btn pri" onClick={finish}>
              Done <Check size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage !== "running" || !current) return null;

  // ---------- running step ----------
  const onScreen = path === current.route;
  const pct = Math.round((step / total) * 100);

  // card placement
  let cardStyle: React.CSSProperties;
  let centered = false;
  if (rect) {
    const below = rect.bottom + 16;
    const cardH = 230;
    const placeBelow = below + cardH < window.innerHeight || rect.top < cardH + 16;
    const left = Math.min(Math.max(rect.left, 16), window.innerWidth - 376);
    cardStyle = placeBelow
      ? { top: rect.bottom + 14, left }
      : { top: Math.max(16, rect.top - cardH - 6), left };
  } else {
    centered = true;
    cardStyle = {};
  }

  return (
    <div className="ct-overlay">
      {rect ? (
        <div
          className="ct-ring"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
        />
      ) : (
        <div className="ct-backdrop" />
      )}
      <div className={"ct-card" + (centered ? " ct-center" : "")} style={cardStyle} role="dialog">
        <div className="ct-top">
          <span className="ct-count">
            <b>{step}</b>/{total} steps completed
          </span>
          <button className="ct-x" aria-label="Exit tutorial" onClick={exit}>
            <X size={18} />
          </button>
        </div>
        <div className="ct-bar">
          <i style={{ width: pct + "%" }} />
        </div>
        <div className="ct-kicker">{current.kicker}</div>
        <h3>{current.title}</h3>
        <p>{current.body}</p>
        {current.hint && (
          <div className="ct-hint">
            <Lightbulb size={16} /> <span>{current.hint}</span>
          </div>
        )}
        {!onScreen && (
          <div className="ct-hint" style={{ background: "#eef0f3", color: "#19191d" }}>
            <ArrowRight size={16} />
            <span>
              This step is on another screen.{" "}
              <button
                className="ct-skip"
                style={{ padding: 0, textDecoration: "underline" }}
                onClick={() => router.push(current.route)}
              >
                Take me there
              </button>
            </span>
          </div>
        )}
        <div className="ct-actions">
          {step > 0 ? (
            <button className="ct-btn ghost" onClick={back}>
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <button className="ct-skip" onClick={exit}>
              Exit
            </button>
          )}
          <span className="ct-spacer" />
          <button className="ct-skip" onClick={advance}>
            Skip
          </button>
          <button className="ct-btn pri" onClick={advance}>
            {step === total - 1 ? "Finish" : "Next"} <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
