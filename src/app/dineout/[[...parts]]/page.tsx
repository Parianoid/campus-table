import { notFound } from "next/navigation";
import { venues } from "@/lib/venues";
import { Dineout } from "@/components/dineout";
export default async function Page({
  params,
}: {
  params: Promise<{ parts?: string[] }>;
}) {
  const { parts = [] } = await params;
  const [section = "home", slug, tab = "overview"] = parts;
  if (section === "restaurants" || section === "staff") {
    if (
      !venues.some((v) => v.slug === slug) ||
      parts.length > (section === "staff" ? 2 : 3) ||
      ![
        "overview",
        "photos",
        "reviews",
        "menu",
        "reserve",
        "pay",
        "table",
      ].includes(tab)
    )
      notFound();
  } else if (
    parts.length > 1 ||
    !["home", "discover", "group", "bookings", "saved"].includes(section)
  )
    notFound();
  return (
    <Dineout key={parts.join("/")} section={section} slug={slug} tab={tab} />
  );
}
