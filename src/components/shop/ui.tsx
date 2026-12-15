import { useEffect, useRef, type ReactNode } from "react";
import { Minus, Plus, X } from "lucide-react";
import { money } from "@/lib/campus";
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      className="sheet"
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="spread sheetTitle">
          <h2>{title}</h2>
          <button className="circle" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Step({
  qty,
  set,
  max = 30,
}: {
  qty: number;
  set: (n: number) => void;
  max?: number;
}) {
  return (
    <div className="step">
      <button aria-label="Decrease" onClick={() => set(qty - 1)}>
        <Minus size={16} />
      </button>
      <b key={qty} aria-live="polite">
        {qty}
      </b>
      <button
        aria-label="Increase"
        disabled={qty >= max}
        onClick={() => set(qty + 1)}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
export function Price({ n }: { n: number }) {
  return (
    <span key={n} className="pop">
      {money(n)}
    </span>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
