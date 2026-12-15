import postgres from "postgres";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

// A key represents a consistency boundary, e.g. all members and packs in one
// party. Keep external work outside the synchronous transaction callback.
type Mutation<T, R> = (state: T) => R;

let local: DatabaseSync | undefined;
let pool: ReturnType<typeof postgres> | undefined;
let migrated: Promise<void> | undefined;

async function migrate(sql: ReturnType<typeof postgres>) {
  // Serialize cold starts. Also supported behind transaction-mode poolers.
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(297403, 1)`;
    await tx`create schema if not exists campus_private`;
    await tx`create table if not exists campus_private.state (
      key text primary key, payload jsonb not null,
      updated_at timestamptz not null default now()
    )`;
  });
}

function apply<T, R>(json: string, mutate: Mutation<T, R>) {
  const state: T = JSON.parse(json);
  const result = mutate(state);
  if (result instanceof Promise) throw new Error("Database mutations must be synchronous.");
  return { result, payload: JSON.stringify(state) };
}

export async function transact<T, R>(key: string, initial: T, mutate: Mutation<T, R>): Promise<R> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const sql = (pool ??= postgres(url, {
      max: 3,
      idle_timeout: 10,
      connect_timeout: 8,
      prepare: false,
      onnotice: () => {},
    }));
    migrated ??= migrate(sql).catch((error) => {
      migrated = undefined;
      throw error;
    });
    await migrated;
    const outcome = await sql.begin(async (tx) => {
      await tx`insert into campus_private.state (key, payload)
        values (${key}, ${JSON.stringify(initial)}::text::jsonb) on conflict (key) do nothing`;
      const [row] = await tx`select payload from campus_private.state where key = ${key} for update`;
      const before = JSON.stringify(row.payload);
      const { result, payload } = apply(before, mutate);
      if (before !== payload) {
        await tx`update campus_private.state set payload = ${payload}::text::jsonb, updated_at = now() where key = ${key}`;
      }
      return { result };
    });
    return outcome.result;
  }

  if (process.env.VERCEL) throw new Error("Configure DATABASE_URL or POSTGRES_URL for shared storage.");
  if (!local) {
    const { DatabaseSync } = await import("node:sqlite");
    const dir = process.env.CAMPUS_PARTY_DIR || join(process.cwd(), ".campus-parties");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    local ??= new DatabaseSync(join(dir, "store.sqlite"));
    local.exec(
      "PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, payload TEXT NOT NULL)",
    );
  }
  const db = local;
  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db.prepare("SELECT payload FROM state WHERE key = ?").get(key);
    const { result, payload } = apply(row ? String(row.payload) : JSON.stringify(initial), mutate);
    if (row?.payload !== payload)
      db.prepare("INSERT OR REPLACE INTO state (key, payload) VALUES (?, ?)").run(key, payload);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
