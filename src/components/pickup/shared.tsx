import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { findDish, midnight, type Line, type Snapshot } from "@/lib/pickup";
import type { Action } from "@/lib/pickup-store";

export type Submit = (command: Action | { pin: string }, success: string) => Promise<boolean>;
export const Context = createContext<{ data: Snapshot; send: Submit; busy: boolean } | null>(null);
export function usePickup() {
  return useContext(Context)!;
}

const calendar = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
});
const clock = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata",
});
export const date = (time: number) => calendar.format(time);
export const hour = (time: number) => clock.format(time);
export const packing = (item: Line) => [item.prep, item.option, item.note].filter(Boolean).join(" · ");
export const label = (item: Line) => item.count + " × " + findDish(item.item).name;

export function Sheet({ name, close, children }: { name: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="pk-sheet"
      aria-label={name}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="pk-body">
        <div className="pk-row">
          <h2>{name}</h2>
          <button aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Slots({
  times,
  now,
  value,
  select,
}: {
  times: number[];
  now: number;
  value: number;
  select: (time: number) => void;
}) {
  if (!times.length)
    return <p role="status">No slots fit this basket. Try smaller quantities or a different canteen.</p>;
  return (
    <div className="pk-scroll" role="group" aria-label="Available pickup times">
      {times.map((t) => (
        <button key={t} aria-pressed={value === t} onClick={() => select(t)}>
          <small>{midnight(t) === midnight(now) ? "Today" : "Tomorrow"}</small>
          {hour(t)}
        </button>
      ))}
    </div>
  );
}
