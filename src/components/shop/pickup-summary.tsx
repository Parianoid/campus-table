import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { active, findDish, type Ticket } from "@/lib/pickup";
import { money, remaining } from "@/lib/campus";
import { useShop } from "./store";

export function PickupSummary({ home = false }: { home?: boolean }) {
  const { legacy, clock } = useShop();
  const [tickets, set] = useState<Ticket[]>([]);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function load() {
      try {
        const res = await fetch("/api/pickup?view=pickup", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (controller.signal.aborted) return;
        set(data.tickets);
        fail(false);
        if (data.tickets.some(active)) timer = window.setTimeout(load, 30000);
      } catch {
        if (!controller.signal.aborted) fail(true);
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
  const visible = home ? tickets.filter(active).slice(0, 1) : tickets;
  return (
    <>
      {!home && legacy.pass && (
        <div className="panel">
          <b>
            Previous {legacy.pass.tier} demo pass · {remaining(legacy, clock)}{" "}
            credits
          </b>
          <p>
            Saved on this device. New canteen passes have a separate balance.
          </p>
        </div>
      )}
      {!home && failed && (
        <Link href="/pickup" className="action">
          Pickup history unavailable · Open pickup to retry
        </Link>
      )}
      {visible.map((t) => (
        <Link key={t.id} href="/pickup" className="panel spread">
          <div>
            <h3>
              {t.name} · {t.status} <ChevronRight size={18} />
            </h3>
            <p>
              {new Date(t.slot).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              IST · {money(t.total)}
              {t.passId ? " + one thali credit" : ""}
            </p>
            <small>
              {t.lines
                .map((l) => l.count + " × " + findDish(l.item).name)
                .join(" · ")}
            </small>
          </div>
        </Link>
      ))}
    </>
  );
}
