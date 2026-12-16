import { useState, useEffect, useRef } from "react";
import type { Command, Snapshot } from "@/lib/dining-session";
export function useRegister(slug: string, id = "", booking = "", poll = false) {
  const endpoint =
    "/api/dining?" + new URLSearchParams({ slug, id, booking }).toString();
  const [data, set] = useState<Snapshot>();
  const [busy, lock] = useState(false);
  const [problem, error] = useState("");
  const [offline, fail] = useState(false);
  const pending = useRef(false),
    version = useRef(0),
    retry = useRef({ signature: "", operation: "" });
  useEffect(() => {
    let current = true,
      timer: number;
    async function refresh() {
      const v = version.current;
      try {
        const res = await fetch(endpoint, {
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        });
        const next = await res.json();
        if (!current || pending.current || version.current !== v) return;
        if (!res.ok) {
          error(next.error);
          return;
        }
        set(next);
        fail(false);
      } catch {
        if (current) fail(true);
      } finally {
        if (current && (poll || !id))
          timer = window.setTimeout(refresh, poll ? 3600 : 40000);
      }
    }
    void refresh();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [endpoint, poll, id]);
  async function send(input: Omit<Command, "operation">, target = id) {
    if (pending.current) return;
    version.current++;
    pending.current = true;
    lock(true);
    error("");
    const signature = JSON.stringify([input, target]);
    if (retry.current.signature !== signature)
      retry.current = { signature, operation: crypto.randomUUID() };
    try {
      const res = await fetch(
        "/api/dining?" + new URLSearchParams({ slug, id: target, booking }),
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...input,
            operation: retry.current.operation,
          }),
          signal: AbortSignal.timeout(15000),
        },
      );
      const next = await res.json();
      if (!res.ok) {
        error(next.error);
        return;
      }
      retry.current.signature = "";
      set(next);
      fail(false);
      return next as Snapshot;
    } catch {
      error("Connection lost. Repeat this action to retry safely.");
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return {
    send,
    busy,
    data,
    problem: offline ? "Reconnecting to the restaurant…" : problem,
  };
}
