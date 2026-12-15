import Image from "next/image";
import { useState } from "react";
import { money, photo, type Dish } from "@/lib/campus";
import { options, extras, line } from "@/lib/options";
import { useShop } from "./store";
import { Sheet, Step, Price } from "./ui";
export function Customize({ dish: d, index }: { dish: Dish; index?: number }) {
  const { cart, edit, add } = useShop();
  const [item, set] = useState(
    index != null ? cart.lines[index] : line(d.id, 1, d),
  );
  const fields = options(d);
  const max = Math.min(
    30,
    d.stock,
    ...(d.components ?? []).map((c) => c.stock),
  );
  const extra = extras(d, item.picks);
  return (
    <Sheet title={d.name} close={() => edit(null)}>
      <Image
        loading="eager"
        className="wide"
        src={photo(d.image)}
        width={550}
        height={245}
        alt={d.name}
      />
      <p>
        {d.note} · {d.portion} · Serves {d.serves}
      </p>
      <p className="muted">
        Listed allergens · {d.allergens.join(", ") || "Unspecified"}. Shared
        kitchen. Check ingredients with the restaurant.
      </p>
      {d.components && (
        <div className="panel">
          <h3>Inside this combo</h3>
          {d.components.map((c) => (
            <p key={c.name} className="spread">
              1 × {c.name}
              <s>{money(c.price)}</s>
            </p>
          ))}
          <strong className="good">
            Save{" "}
            {money(d.components.reduce((n, c) => n + c.price, 0) - d.price)}{" "}
            together
          </strong>
        </div>
      )}
      {fields.map(({ label, options }, i) => (
        <fieldset key={label}>
          <legend>{label} · choose one</legend>
          <div className="wrap">
            {Object.entries(options).map(([value, cost]) => (
              <button
                key={value}
                className="chip"
                aria-pressed={item.picks[i] === value}
                onClick={() =>
                  set({
                    ...item,
                    picks: item.picks.map((x, j) => (j === i ? value : x)),
                  })
                }
              >
                {value}
                {cost ? " +" + money(cost) : ""}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <label>
        Kitchen note
        <input
          maxLength={150}
          placeholder="e.g. Pack the chutney separately"
          value={item.note}
          onChange={(e) => set({ ...item, note: e.target.value })}
        />
      </label>
      <fieldset>
        <legend>Pack for</legend>
        <div className="wrap">
          {["You", "Roommate"].map((owner) => (
            <button
              key={owner}
              className="chip"
              aria-pressed={item.owner === owner}
              onClick={() => set({ ...item, owner })}
            >
              {owner}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="spread sheetFoot">
        <Step
          qty={item.qty}
          max={max}
          set={(qty) => (qty ? set({ ...item, qty }) : edit(null))}
        />
        <button
          className="cta"
          disabled={!max || item.qty > max}
          onClick={() => add(item, index)}
        >
          {index == null ? "Add to cart" : "Update"} ·{" "}
          <Price n={((d.offer ?? d.price) + extra) * item.qty} />
        </button>
      </div>
    </Sheet>
  );
}
