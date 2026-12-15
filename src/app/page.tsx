import { redirect } from "next/navigation";
import { Shop } from "@/components/shop";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ party?: string }>;
}) {
  const { party } = await searchParams;
  if (party) redirect("/party?room=" + encodeURIComponent(party));
  return <Shop section="home" />;
}
