import { createHash } from "node:crypto";
import postgres from "postgres";
import { venues, menuFor } from "../src/lib/venues";
import { seats, slots, day, oneDay, duration } from "../src/lib/reserve";
import { diningOffers } from "../src/lib/dining";

// Publish an immutable reference snapshot for reporting. Availability still
// depends on live overlapping reservations, blocks and expiring holds.
async function install() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw Error("Configure the destination database first.");
  const now = Date.now();
  const branches = venues.map((v) => ({
    ...v,
    restaurant: v.name,
    menu: menuFor(v),
    offers: diningOffers(v.slug),
    tables: seats(v.slug),
    duration,
    slots: Array.from({ length: 31 }, (_, i) =>
      slots(v.slug, day(now + i * oneDay), now),
    ).flat(),
  }));
  const data = JSON.stringify(branches);
  const revision = createHash("sha256").update(data).digest("hex");
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const counts = await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(297403,1)`;
      await tx`create schema if not exists campus_private`;
      await tx`create table if not exists campus_private.dining_catalogue_v1(
 revision text primary key, created_at timestamptz not null default now(),
 branches jsonb not null check(jsonb_typeof(branches)='array'))`;
      await tx`insert into campus_private.dining_catalogue_v1(revision,branches)
 values(${revision},${data}::text::jsonb) on conflict(revision) do nothing`;
      const [row] = await tx`select count(*) as branches,
 sum(jsonb_array_length(b->'menu')) as dishes,
 sum(jsonb_array_length(b->'tables')) as tables,
 sum(jsonb_array_length(b->'offers')) as offers,
 sum(jsonb_array_length(b->'slots')) as slots
 from campus_private.dining_catalogue_v1 cross join lateral jsonb_array_elements(branches) b
 where revision=${revision}`;
      if (
        Number(row.branches) !== branches.length ||
        Number(row.dishes) !==
          branches.reduce((sum, b) => sum + b.menu.length, 0)
      )
        throw Error("Catalogue verification failed.");
      return row;
    });
    console.log(revision.slice(0, 12), counts);
  } finally {
    await sql.end();
  }
}
install().catch(() => {
  console.error(
    "Could not publish dining catalogue. Check database access and schema permissions.",
  );
  process.exitCode = 1;
});
