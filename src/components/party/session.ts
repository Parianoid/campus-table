import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updateCampus } from "@/lib/campus";
import type { RoomResult } from "@/lib/party";

export type Mutation = (fields: Record<string, unknown>) => Promise<boolean>;
const legacyKey = "campus-party-memberships-v3";
const activeKey = "campus-active-party";
// randomUUID is unavailable on HTTP LAN previews.
function uuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + b.toString(16).padStart(2, "0"),
  ).join("");
}
class RoomError extends Error {}

async function send(id: string, fields?: Record<string, unknown>): Promise<RoomResult> {
  const headers = new Headers();
  let legacy: Record<string, string> = {};
  try {
    legacy = JSON.parse(localStorage.getItem(legacyKey) ?? "{}");
  } catch {}
  if (legacy?.[id]) headers.set("authorization", legacy[id]);
  if (fields) headers.set("content-type", "application/json");
  if (document.hidden) headers.set("x-party-background", "1");
  const response = await fetch("/api/party?id=" + encodeURIComponent(id), {
    method: fields ? "POST" : "GET",
    cache: "no-store",
    headers,
    body: fields ? JSON.stringify(fields) : undefined,
    signal: AbortSignal.timeout(12_000),
  });
  const result = await response.json();
  if (!response.ok) throw new RoomError(result.error ?? "Couldn’t open this party.");
  if (legacy?.[id] && result.party) {
    delete legacy[id];
    try {
      localStorage.setItem(legacyKey, JSON.stringify(legacy));
    } catch {}
  }
  return result;
}

export function useParty(invite?: string) {
  const router = useRouter();
  const [data, setData] = useState<RoomResult>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [resume, setResume] = useState("");
  const [id, setId] = useState(invite);
  const [now, setNow] = useState(0);
  const [restart, setRestart] = useState(0);
  const working = useRef(false);
  const serial = useRef(0);
  const saved = useRef("");
  const room = data && "party" in data ? data : null;
  const me = room?.party.members.find((item) => item.id === room.member);

  const apply = useCallback(
    (result: RoomResult) => {
      setOffline(false);
      setData(result);
      if ("party" in result) {
        setNow(result.now);
        const { party } = result;
        const receipt = party.receipt;
        try {
          localStorage.setItem(activeKey, party.id);
          if (receipt && saved.current !== receipt.id) {
            updateCampus((current) =>
              current.food.some((item) => item.id === receipt.id)
                ? current
                : {
                    ...current,
                    food: [
                      {
                        id: receipt.id,
                        orderType: "Party",
                        detail: `Party order · ${party.vendor}`,
                        total: receipt.total,
                        receipt,
                      },
                      ...current.food,
                    ],
                  },
            );
            saved.current = receipt.id;
          }
        } catch {
          /* Server receipt remains accessible through the invite. */
        }
      } else if ("left" in result) {
        try {
          localStorage.removeItem(activeKey);
        } catch {}
        router.replace("/party");
      }
    },
    [router],
  );

  const closed = !!room?.party.receipt;
  useEffect(() => {
    if (!id) {
      const timer = setTimeout(() => {
        try {
          const last = localStorage.getItem(activeKey);
          if (last && /^[0-9a-f-]{36}$/.test(last)) setResume(last);
        } catch {}
      }, 0);
      return () => clearTimeout(timer);
    }
    if (closed) return;
    let stopped = false;
    let polling = false;
    let backgroundTick = 0;
    async function poll() {
      if (!id || working.current || polling) return;
      // Load a background invite immediately. Subsequent checks run at a
      // lower cadence without marking a hidden participant as present.
      if (document.hidden && backgroundTick++ % 3 !== 0) return;
      polling = true;
      const version = serial.current;
      try {
        const result = await send(id);
        if (!stopped && version === serial.current) apply(result);
      } catch (reason) {
        if (stopped || version !== serial.current) return;
        if (reason instanceof RoomError) setError(reason.message);
        else setOffline(true);
      } finally {
        polling = false;
      }
    }
    void poll();
    const timer = setInterval(poll, 3500);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("online", poll);
    };
  }, [apply, id, closed, restart]);

  const change: Mutation = async (fields) => {
    if (working.current) return false;
    serial.current++;
    working.current = true;
    setPending(true);
    setError("");
    try {
      const target = id || uuid();
      const payload = { operation: uuid(), version: room?.party.revision, revision: me?.revision, ...fields };
      let result: RoomResult;
      try {
        result = await send(target, payload);
      } catch (reason) {
        if (reason instanceof RoomError) throw reason;
        result = await send(target, payload);
      }
      if (fields.action === "create" || fields.action === "join")
        window.scrollTo({ top: 0, behavior: "instant" });
      apply(result);
      if (!id) {
        setId(target);
        history.replaceState(null, "", "/party?room=" + target);
      }
      return true;
    } catch (reason) {
      setError(
        reason instanceof RoomError
          ? reason.message
          : "Couldn’t confirm the change. Check your connection and retry.",
      );
      setRestart((v) => v + 1);
      return false;
    } finally {
      working.current = false;
      setPending(false);
    }
  };
  return {
    change,
    error,
    offline,
    pending,
    me,
    room,
    now,
    resume,
    invitation: data && "invite" in data ? data.invite : null,
    clear: () => setError(""),
    retry: () => {
      setError("");
      setRestart((v) => v + 1);
    },
  };
}
