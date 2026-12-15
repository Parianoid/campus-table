import { money } from "./campus";
export function ist(now: number) {
  return new Date(now + 19800000);
}
export const campaigns = [
  ["MOMO50", "₹50 off six veg momos", "Momo Junction", 180],
  ["STUDENT", "15% off campus meals up to ₹60", "Food", 199],
  ["WELCOME", "₹70 off your first order", "All", 299],
  ["PANTRY", "10% off groceries up to ₹80", "Instamart", 250],
  ["TWINS", "Buy two identical rolls, get the second free", "Wok & Roll", 0],
  ["FREERIDE", "Free delivery on one merchant share", "All", 399],
  ["NIGHT", "₹40 off after 10 pm until 5 am", "Food", 199],
  ["WEEKEND", "₹45 off Saturday and Sunday", "All", 275],
  ["LIGHTS", "₹90 off during the Diwali campaign, 20 Oct – 15 Nov", "All", 499],
  ["LUNCH", "₹30 off from noon to 3 pm", "Food", 199],
] as const;
export const expiry = "31 Dec 2027";
type Base = { id: string; qty: number; regular: number; markdown: number };
export function promotions(
  name: string,
  items: Base[],
  fee: number,
  first: boolean,
  now: number,
) {
  const date = ist(now),
    h = date.getUTCHours(),
    day = date.getUTCDay(),
    md = date.getUTCMonth() * 100 + 100 + date.getUTCDate();
  const regular = items.reduce((s, i) => s + i.regular * i.qty, 0);
  const markdown = items.reduce((s, i) => s + i.markdown * i.qty, 0);
  const choices = campaigns.map(([code, title, target, min]) => {
    let reason =
      target === "All" ||
      target === name ||
      (target === "Food" && name !== "Instamart")
        ? ""
        : "Only for " + target;
    if (date.getUTCFullYear() > 2027) reason = "Campaign ended";
    else if (!reason && regular < min * 100)
      reason =
        "Add " + money(min * 100 - regular) + " to reach " + money(min * 100);
    let savings = 0;
    switch (code) {
      case "MOMO50":
        savings = 5000;
        if (!items.some((i) => i.id === "momos-six"))
          reason = "Add six steamed veg momos";
        break;
      case "STUDENT":
        savings = Math.min(6000, Math.round(regular * 0.15));
        break;
      case "WELCOME":
        savings = 7000;
        if (!first) reason = "First order only";
        break;
      case "PANTRY":
        savings = Math.min(8000, Math.round(regular * 0.1));
        break;
      case "TWINS":
        savings =
          items.find((i) => i.id === "roll" && i.qty >= 2)?.regular ?? 0;
        if (!savings) reason = "Add two matching paneer kathi rolls";
        break;
      case "FREERIDE":
        savings = fee;
        break;
      case "NIGHT":
        savings = 4000;
        if (h >= 5 && h < 22) reason = "Available 10 pm – 5 am";
        break;
      case "WEEKEND":
        savings = 4500;
        if (day > 0 && day < 6) reason = "Only on weekends";
        break;
      case "LIGHTS":
        savings = 9000;
        if (md < 1020 || md > 1115) reason = "Outside festival dates";
        break;
      case "LUNCH":
        savings = 3000;
        if (h < 12 || h >= 15) reason = "Available noon – 3 pm";
        break;
    }
    return {
      code: code as string,
      title,
      reason,
      savings: reason ? 0 : savings,
    };
  });
  return [
    { code: "", title: "Item offers", reason: "", savings: markdown },
    ...choices,
  ].sort((a, b) => b.savings - a.savings);
}
