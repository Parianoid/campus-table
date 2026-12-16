import {
  useState,
  useEffect,
  useContext,
  createContext,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";
import { createFilters, type Filters, type Available } from "@/lib/outings";
import { areas, today } from "@/lib/venues";
import {
  CalendarDays,
  ChevronDown,
  MapPin,
  Users,
  Wallet,
  SlidersHorizontal,
  ArrowDownUp,
} from "lucide-react";
import { amenities, cuisines, sortLabels } from "@/lib/outings";
import { Sheet, Step } from "../shop/ui";

export function useAvailable(date: string, guests: number, time = "") {
  const [result, update] = useState<{ key: string; data: Available } | null>(
    null,
  );
  const [failed, fail] = useState(false);
  const key = new URLSearchParams({
    date,
    guests: String(guests),
    time,
  }).toString();
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function refresh() {
      try {
        const response = await fetch("/api/reserve?" + key, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const { availability } = await response.json();
        if (!controller.signal.aborted) {
          update({ key, data: availability });
          fail(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          update(null);
          fail(true);
        }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(refresh, 30000);
    }
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [key]);
  return {
    available: result?.key === key ? result.data : {},
    pending: result?.key !== key && !failed,
    failed,
  };
}
function stored<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("dine-" + key) ?? "null") ?? fallback
    );
  } catch {
    return fallback;
  }
}
function save(key: string, data: unknown) {
  try {
    localStorage.setItem("dine-" + key, JSON.stringify(data));
  } catch {}
}
function usePrefs() {
  const params = useSearchParams();
  const [f, update] = useState<Filters>(() => {
    const prev = stored<Partial<Filters>>("plans", {});
    const state = window.history.state?.dining;
    const base = { ...createFilters(), ...prev };
    if (base.date < today()) base.date = today();
    const collection = params.get("collection") ?? "";
    if (collection === "Biggest offers") {
      base.sort = 4;
      base.discount = 50;
    }
    if (collection === "Student specials") base.sort = 6;
    if (collection === "Available tables") base.tags = ["Tables available"];
    if (collection === "Near campus") {
      base.sort = 1;
      base.radius = 5;
    }
    if (params.get("cuisine")) base.cuisine = params.get("cuisine")!;
    return state?.url === location.href
      ? state.filters
      : { ...base, collection, q: params.get("q") ?? "" };
  });
  function apply(patch: Partial<Filters>) {
    const filters = { ...f, ...patch };
    update(filters);
    const { area, date, time, guests, person, two } = filters;
    save("plans", { area, date, time, guests, person, two });
    window.history.replaceState(
      { ...window.history.state, dining: { url: location.href, filters } },
      "",
    );
  }
  const [saved, mark] = useState<string[]>(() => stored("saved", []));
  const [compare, pin] = useState<string[]>(() => stored("compare", []));
  const [recent, remember] = useState<string[]>(() => stored("recent", []));
  const toggle = (
    name: string,
    list: string[],
    write: (next: string[]) => void,
    id: string,
    limit: number,
  ) => {
    const next = list.includes(id)
      ? list.filter((s) => s !== id)
      : [id, ...list].slice(0, limit);
    save(name, next);
    write(next);
  };
  const [sheet, show] = useState("");
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  return {
    f,
    apply,
    now,
    sheet,
    show,
    saved,
    compare,
    recent,
    remember,
    toggleSaved: (id: string) => toggle("saved", saved, mark, id, 100),
    toggleCompare: (id: string) => toggle("compare", compare, pin, id, 3),
    ...useAvailable(f.date, f.guests, f.time),
  };
}
const Context = createContext<ReturnType<typeof usePrefs> | null>(null);
export function Plan({ children }: { children: ReactNode }) {
  const value = usePrefs();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const usePlan = () => useContext(Context)!;
const bounds = {
  person: [50, 5000, 50, "₹ per guest"],
  two: [100, 10000, 100, "₹ for two"],
  radius: [1, 80, 1, "Distance in km"],
  rating: [0, 5, 0.1, "Dining rating from"],
  discount: [0, 50, 5, "Minimum discount %"],
} as const;
export function PlanBar({ full = false }: { full?: boolean }) {
  const { f, show, apply, sheet, now } = usePlan();
  const active =
    f.tags.length +
    Number(!!f.cuisine) +
    Number(f.rating > 0) +
    Number(f.discount > 0) +
    Number(f.radius < 80);
  const timeLabel =
    f.date === today()
      ? "Today"
      : new Date(f.date + "T00:00:00").toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
        });
  const toggle = (t: string) =>
    apply({
      tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t],
    });
  const ranges = (Object.keys(bounds) as (keyof typeof bounds)[]).map((k) => {
    const [min, max, step, label] = bounds[k];
    return (
      <label key={k}>
        {label} · {f[k]}
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={f[k]}
          onChange={(e) => apply({ [k]: +e.target.value })}
        />
      </label>
    );
  });
  return (
    <>
      <div className={full ? "do-bar" : "do-bar do-compact"}>
        <button onClick={() => show("Location")}>
          <MapPin />
          {f.area}
          <ChevronDown />
        </button>
        <button onClick={() => show("Date and time")}>
          <CalendarDays />
          {timeLabel} {f.time}
          <ChevronDown />
        </button>
        <button onClick={() => show("Guests")}>
          <Users />
          {f.guests} {f.guests === 1 ? "guest" : "guests"}
          <ChevronDown />
        </button>
        <button onClick={() => show("Budget")}>
          <Wallet />
          {f.person < 5000 || f.two < 10000
            ? "≤ ₹" + Math.min(f.person, f.two / 2) + " each"
            : "Budget"}
          <ChevronDown />
        </button>
        {full && (
          <>
            <button onClick={() => show("Filters")}>
              <SlidersHorizontal />
              Filters {active || ""}
            </button>
            <button onClick={() => show("Sort")}>
              <ArrowDownUp />
              {sortLabels[f.sort]}
            </button>
          </>
        )}
      </div>
      {sheet && (
        <Sheet title={sheet} close={() => show("")}>
          {sheet === "Location" && (
            <div className="wrap">
              {["Mumbai", ...areas].map((area) => (
                <button
                  className="chip"
                  key={area}
                  aria-pressed={area === f.area}
                  onClick={() => {
                    apply({ area });
                    show("");
                  }}
                >
                  {area}
                </button>
              ))}
            </div>
          )}
          {sheet === "Date and time" && (
            <>
              <p>Next 31 days · Mumbai time</p>
              <div className="do-calendar">
                {Array.from({ length: 31 }, (_, i) => {
                  const date = today(now + i * 86400000);
                  const day = new Date(date + "T12:00:00");
                  return (
                    <button
                      key={date}
                      className="choice"
                      aria-pressed={date === f.date}
                      onClick={() => apply({ date, time: "" })}
                    >
                      <small>
                        {day.toLocaleDateString("en-IN", { weekday: "short" })}
                      </small>
                      {day.toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </button>
                  );
                })}
              </div>
              <h3>Arrival</h3>
              <div className="wrap">
                {[
                  "",
                  ...Array.from(
                    { length: 32 },
                    (_, i) =>
                      String(7 + Math.floor(i / 2)).padStart(2, "0") +
                      ":" +
                      (i % 2 ? "30" : "00"),
                  ),
                ].map((time) => (
                  <button
                    className="chip"
                    key={time}
                    disabled={
                      !!time &&
                      Date.parse(f.date + "T" + time + ":00+05:30") <
                        now + 600000
                    }
                    aria-pressed={time === f.time}
                    onClick={() => apply({ time })}
                  >
                    {time || "Any time"}
                  </button>
                ))}
              </div>
            </>
          )}
          {sheet === "Guests" && (
            <div className="spread">
              Guests per table
              <Step
                max={8}
                qty={f.guests}
                set={(guests) => apply({ guests: Math.max(1, guests) })}
              />
            </div>
          )}
          {sheet === "Budget" && ranges.slice(0, 2)}
          {sheet === "Filters" && (
            <>
              {ranges.slice(2)}
              <h3>Food, facilities & seating</h3>
              <div className="wrap">
                {amenities.map((t) => (
                  <button
                    className="chip"
                    key={t}
                    aria-pressed={f.tags.includes(t)}
                    onClick={() => toggle(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <h3>Cuisine</h3>
              <div className="wrap">
                {cuisines.map((c) => (
                  <button
                    key={c}
                    className="chip"
                    aria-pressed={f.cuisine === c}
                    onClick={() => apply({ cuisine: f.cuisine === c ? "" : c })}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </>
          )}
          {sheet === "Sort" &&
            sortLabels.map((label, sort) => (
              <button
                className="choice"
                key={label}
                aria-pressed={sort === f.sort}
                onClick={() => {
                  apply({ sort });
                  show("");
                }}
              >
                {label}
              </button>
            ))}
          <div className="sheetFoot spread">
            <button className="action" onClick={() => apply(createFilters())}>
              Clear all
            </button>
            <button className="cta" onClick={() => show("")}>
              Done
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
