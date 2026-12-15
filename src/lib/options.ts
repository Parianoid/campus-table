import type { Dish } from "./campus";
export type Choice = { label: string; options: Record<string, number> };
export function options(d: Dish): Choice[] {
  const list: Choice[] = [];
  function add(label: string, options: Record<string, number>) {
    list.push({ label, options });
  }
  const text = d.name.toLowerCase();
  const sweet =
    /sweet|dessert|shake|coffee|chai|juice|tea |lime|ice cream|brownie|kulfi|lassi|jamun|mocha|chocolate|lemonade/i.test(
      text + " " + d.kind,
    ) && !d.components;
  if (!sweet) {
    const diet: Record<string, number> = /jain/i.test(text)
      ? { Jain: 0 }
      : { [d.veg ? "Regular vegetarian" : "Regular"]: 0 };
    if (d.jain) diet.Jain = 0;
    if (d.noOnion) diet["No onion or garlic"] = 0;
    add("Preparation", diet);
    add("Spice", { Regular: 0, Mild: 0, Spicy: 0 });
    if (/butter|pav|naan/.test(text))
      add("Butter", { "Standard butter": 0, "Less butter": 0 });
    else if (/fried|griddled|stir/i.test(d.method))
      add("Oil", { "Standard oil": 0, "Less oil": 0 });
    if (/momo|roll|burger|fries/.test(text))
      add("Sauce", { "On the side": 0, "No sauce": 0, "Extra dip": 1000 });
    if (/pav|dosa|idli|chaat/.test(text))
      add("Chutney", { "As served": 0, "Extra chutney": 1000 });
    if (/burger|pizza|sandwich|pav bhaji/.test(text) && !d.vegan)
      add("Cheese", { "As listed": 0, "Extra cheese": 2500 });
    if (/naan|roti|curry|masala|dal fry/.test(text))
      add("Bread", { "As listed": 0, "Add roti": 1800, "Add naan": 3500 });
    if (d.components?.some((c) => /cola|drink/i.test(c.name)))
      add("Drink", { Cola: 0, "Lime soda": 1000, "Bottled water": 0 });
    else if (!d.components)
      add("Make it a meal", {
        "Dish only": 0,
        "Add cola · 250 ml": 4000,
        "Add water · 500 ml": 2000,
      });
  } else if (/coffee|tea |juice|shake|lassi|chai/.test(text))
    add("Size", { Standard: 0, "Large (+100 ml)": 2500 });
  return list;
}
export type Line = {
  id: string;
  qty: number;
  picks: string[];
  note: string;
  owner: string;
};
export function line(id: string, qty = 1, dish?: Dish): Line {
  return {
    id,
    qty,
    picks: dish ? options(dish).map((c) => Object.keys(c.options)[0]) : [],
    note: "",
    owner: "You",
  };
}
export function extras(d: Dish, picks: string[]) {
  const fields = options(d);
  if (fields.length !== picks.length) throw Error("Check preparation choices");
  return fields.reduce((sum, c, i) => {
    if (typeof picks[i] !== "string" || !Object.hasOwn(c.options, picks[i]))
      throw Error("Unavailable preparation");
    return sum + c.options[picks[i]];
  }, 0);
}
