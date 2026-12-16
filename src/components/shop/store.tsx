"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useSyncExternalStore,
  useRef,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { blank, quote, type Cart, type History } from "@/lib/basket";
import {
  readCampus,
  campusFallback,
  subscribeCampus,
  type Dish,
} from "@/lib/campus";
import { line, type Line } from "@/lib/options";
function useStore() {
  const router = useRouter();
  const legacy = useSyncExternalStore(
    subscribeCampus,
    readCampus,
    campusFallback,
  );
  const [clock, setClock] = useState(0);
  const [cart, set] = useState<Cart>(blank);
  const [history, setHistory] = useState<History>({ orders: [], events: [] });
  const [offline, fail] = useState(false);
  const [busy, lock] = useState(false);
  const [message, notify] = useState("");
  const [editing, edit] = useState<{ dish: Dish; index?: number } | null>(null);
  const pending = useRef(false);
  const key = useRef("");
  const [compare, pin] = useState<string[]>([]);
  function change(next: Cart) {
    if (next.lines.length > 60) {
      notify("A basket holds up to 60 different items.");
      return;
    }
    const reset = next.lines !== cart.lines;
    if (reset && next.split && next.split.mode === "Item-wise") {
      next = { ...next, split: undefined };
      notify("Basket changed. Review the group split.");
    }
    if (reset)
      next = {
        ...next,
        mode: next.mode < 3 && next.lines.length >= 2 ? next.mode : 0,
      };
    key.current = crypto.randomUUID();
    localStorage.setItem(
      "ct-cart",
      JSON.stringify({ cart: next, key: key.current }),
    );
    set(next);
  }
  function add(value: Line, index?: number) {
    const lines = [...cart.lines];
    if (index != null) lines.splice(index, 1);
    const match = lines.findIndex(
      (l) =>
        l.id === value.id &&
        l.owner === value.owner &&
        l.note === value.note &&
        JSON.stringify(l.picks) === JSON.stringify(value.picks),
    );
    const qty = value.qty + (lines[match]?.qty ?? 0);
    if (qty > 30) {
      notify("Maximum 30 per line");
      return;
    }
    if (match !== -1) lines.splice(match, 1);
    if (qty > 0) lines.push({ ...value, qty });
    change({ ...cart, lines, mode: 0 });
    edit(null);
    notify(
      qty === 0
        ? "Removed from cart"
        : index == null
          ? "Added to cart"
          : "Cart updated",
    );
  }
  const quantity = (id: string) =>
    cart.lines.filter((l) => l.id === id).reduce((s, l) => s + l.qty, 0);
  const grocery = (id: string, delta: number) => add(line(id, delta));
  async function sync(payload?: Record<string, unknown>) {
    if (pending.current) return false;
    pending.current = true;
    lock(true);
    try {
      const res = await fetch(
        "/api/orders",
        payload
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            }
          : { cache: "no-store" },
      );
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setHistory(data);
      fail(false);
      return true;
    } catch (e) {
      notify(e instanceof Error ? e.message : "Try again");
      if (!payload) fail(true);
      return false;
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  useEffect(() => {
    const boot = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem("ct-cart");
        if (raw) {
          const saved = JSON.parse(raw);
          quote(saved.cart, true, Date.now());
          set(saved.cart);
          key.current = saved.key;
        }
      } catch {
        notify("Saved basket unavailable. Start a new order.");
      }
      setClock(Date.now());
      void sync();
    }, 0);
    const timer = setInterval(() => setClock(Date.now()), 15000);
    return () => {
      clearTimeout(boot);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 2600);
      return () => clearTimeout(t);
    }
  }, [message]);
  const bill = quote(cart, !history.orders.length, clock);
  async function checkout(payment: string) {
    key.current ||= crypto.randomUUID();
    const submitted = key.current;
    if (
      await sync({
        id: key.current,
        action: "book",
        cart,
        total: bill.total,
        payment,
      })
    ) {
      if (key.current === submitted) change({ ...blank, gate: cart.gate });
      router.push("/orders");
      notify("Order confirmed");
      return true;
    }
    return false;
  }
  return {
    cart,
    change,
    add,
    quantity,
    grocery,
    history,
    busy,
    offline,
    sync,
    notify,
    message,
    clock,
    bill,
    editing,
    edit,
    checkout,
    compare,
    pin,
    legacy,
  };
}
const Context = createContext<ReturnType<typeof useStore> | null>(null);
export function Provider({ children }: { children: ReactNode }) {
  const state = useStore();
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useShop() {
  return useContext(Context)!;
}
