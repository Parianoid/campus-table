import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { transact } from "../src/lib/db";

// Explicit opt-in for an isolated PostgreSQL test database. Never use the
// deployment database just because a developer pulled the production env.
delete process.env.POSTGRES_URL;
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else {
  delete process.env.VERCEL;
  delete process.env.DATABASE_URL;
  process.env.CAMPUS_PARTY_DIR = mkdtempSync(join(tmpdir(), "campus-db-"));
}

test("concurrent writes serialize and failed edits leave the previous state intact", async () => {
  const key = "test:" + randomUUID();
  const edit = <T>(fn: (s: { quantity: number }) => T) => transact(key, { quantity: 0 }, fn);
  const revisions = await Promise.all(Array.from({ length: 24 }, () => edit((s) => ++s.quantity)));
  assert.deepEqual(
    revisions.sort((a, b) => a - b),
    Array.from({ length: 24 }, (_, i) => i + 1),
  );
  await assert.rejects(
    edit((s) => {
      s.quantity = -1;
      throw new Error("cancelled");
    }),
    /cancelled/,
  );
  assert.equal(await edit((s) => s.quantity), 24);
});
