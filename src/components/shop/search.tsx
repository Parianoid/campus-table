import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search, X, History } from "lucide-react";
import { dishes, restaurants } from "@/lib/campus";
import { products } from "@/lib/products";
const hints = [
  "Search for momos",
  "Search for your favourite restaurant",
  "Search for Jain pav bhaji",
  "Find meals under ₹150",
  "Search for biryani",
];
export function SearchBox({
  text = "",
  set,
  menu = false,
}: {
  text?: string;
  set?: (s: string) => void;
  menu?: boolean;
}) {
  const [q, update] = useState(text);
  const [focus, show] = useState(false);
  const [recent, save] = useState<string[]>([]);
  const [hint, rotate] = useState(0);
  const router = useRouter();
  useEffect(() => {
    if (focus || menu || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const timer = setInterval(
      () => rotate((i) => (i + 1) % hints.length),
      3000,
    );
    return () => clearInterval(timer);
  }, [focus, menu]);
  const suggestions = [
    ...new Set([
      ...recent,
      ...restaurants.map((r) => r.name),
      ...dishes.map((d) => d.name),
      ...products.map((p) => p.name),
    ]),
  ]
    .filter((s) => s.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 5);
  function submit(value: string) {
    if (value.trim())
      localStorage.setItem(
        "ct-recent",
        JSON.stringify([...new Set([value.trim(), ...recent])].slice(0, 6)),
      );
    show(false);
    if (set) {
      set(value);
      update(value);
    } else router.push("/food?q=" + encodeURIComponent(value));
  }
  return (
    <div
      className="find"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit(q);
        }}
      >
        <Search size={22} />
        <input
          type="search"
          aria-label={menu ? "Menu search" : "Search"}
          value={q}
          placeholder={
            menu
              ? "Find a dish on this menu"
              : focus
                ? "Dish, ingredient, restaurant or groceries"
                : ""
          }
          onFocus={() => {
            show(true);
            try {
              save(JSON.parse(localStorage.getItem("ct-recent") || "[]"));
            } catch {
              save([]);
            }
          }}
          onChange={(e) => {
            update(e.target.value);
            set?.(e.target.value);
          }}
        />
        {!q && !focus && !menu && (
          <span className="hint" key={hint}>
            {hints[hint]}
          </span>
        )}
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              update("");
              set?.("");
            }}
          >
            <X size={18} />
          </button>
        )}
        {!set && <button className="cta">Search</button>}
      </form>
      {focus && !menu && (!set || !q) && (
        <div className="suggest">
          {(q
            ? suggestions
            : [
                ...new Set([
                  ...recent,
                  "Momos",
                  "Jain",
                  "Biryani",
                  "Under ₹150",
                  "Cold coffee",
                ]),
              ].slice(0, 6)
          ).map((s) => (
            <button
              key={s}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => submit(s)}
            >
              {recent.includes(s) ? (
                <History size={16} />
              ) : (
                <Search size={16} />
              )}{" "}
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
