"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import type { Snapshot } from "@/lib/pickup";
import { Context, type Submit } from "./shared";
import { Menu } from "./menu";
import { Kitchen, Reservations } from "./tickets";
import { Plans } from "./passes";
import "./pickup.css";

export function PickupView({ screen }: { screen: "pickup" | "passes" | "kitchen" }) {
  return <Session key={screen} screen={screen} />;
}

function Session({ screen }: { screen: "pickup" | "passes" | "kitchen" }) {
  const [data, setData] = useState<Snapshot>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const sending = useRef(false);
  const retry = useRef<{ body: string; id: string } | null>(null);
  const load = useCallback(
    async (body?: string) => {
      const id = ++sequence.current;
      try {
        const response = await fetch("/api/pickup?view=" + screen, {
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
          ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body } : {}),
        });
        const result = await response.json();
        if (id !== sequence.current) return false;
        if (!response.ok) {
          setError(result.error || "Please try again.");
          return false;
        }
        setData(result);
        setError((previous) => (body || previous.startsWith("Connection lost.") ? "" : previous));
        return true;
      } catch {
        if (id === sequence.current) setError("Connection lost. Try again to check the latest status.");
        return false;
      }
    },
    [screen],
  );
  useEffect(() => {
    const refresh = () => {
      if (!sending.current && !document.hidden) void load();
    };
    refresh();
    const timer = setInterval(refresh, screen === "kitchen" || data?.tickets.length ? 7000 : 45000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load, screen, data?.tickets.length]);

  const send: Submit = async (command, success) => {
    if (sending.current) return false;
    sending.current = true;
    setBusy(true);
    const body = JSON.stringify(command);
    if (retry.current?.body !== body) retry.current = { body, id: crypto.randomUUID() };
    const ok = await load(
      "pin" in command ? body : JSON.stringify({ request: retry.current.id, action: command }),
    );
    if (ok) {
      retry.current = null;
      setNotice(success);
    }
    sending.current = false;
    setBusy(false);
    return ok;
  };
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3800);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div className="ct-pickup">
      <nav className="pk-links" aria-label="Campus services">
        {(
          [
            ["pickup", "Campus pickup"],
            ["passes", "Meal passes"],
            ["kitchen", "Kitchen"],
          ] as const
        ).map(([path, label]) => (
          <Link key={path} aria-current={screen === path ? "page" : undefined} href={"/" + path}>
            {label}
          </Link>
        ))}
      </nav>
      {(notice || error) && (
        <div className={error ? "pk-toast bad" : "pk-toast"} role={error ? "alert" : "status"}>
          {!error && <CheckCircle2 size={18} />}
          {error || notice}
          {error && (
            <button
              aria-label="Dismiss"
              onClick={() => {
                setNotice("");
                setError("");
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>
      )}
      {data ? (
        <Context.Provider value={{ data, send, busy }}>
          {screen === "kitchen" ? (
            <Kitchen />
          ) : screen === "passes" ? (
            <Plans />
          ) : (
            <>
              <Reservations />
              <Menu />
            </>
          )}
        </Context.Provider>
      ) : error ? (
        <div className="pk-empty">
          <h2>Pickup is temporarily unavailable</h2>
          <button
            className="pk-primary"
            onClick={() => {
              setError("");
              void load();
            }}
          >
            Retry
          </button>
        </div>
      ) : (
        <div role="status" className="pk-loader">
          Opening the canteen…
        </div>
      )}
      <p className="pk-credit">
        Illustrative campus menus, availability and prices. Payments are simulated.{" "}
        <a href="/pickup/credits.md">Photo credits</a>
      </p>
    </div>
  );
}
