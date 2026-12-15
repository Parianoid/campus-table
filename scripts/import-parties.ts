// One-time trusted local import: node --import tsx scripts/import-parties.ts
// The source files remain untouched. Existing database records always win.
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { transact } from "../src/lib/db";
import { type Party, partyDish } from "../src/lib/party";
import { checkId } from "../src/app/api/party/service";

type Legacy = Omit<Party, "deadline" | "revision" | "mode"> & {
  tokens: Record<string, string>;
  combined: boolean;
};
async function migrate() {
  const directory = process.env.CAMPUS_PARTY_DIR || ".campus-parties";
  let migrated = 0;
  for (const file of await readdir(directory)) {
    if (!file.endsWith(".json")) continue;
    const original: Legacy = JSON.parse(await readFile(join(directory, file), "utf8"));
    const id = checkId(original.id);
    if (id + ".json" !== file) throw Error("Unexpected party file name.");
    const { tokens, combined, ...data } = original;
    const hashed = Object.fromEntries(
      Object.entries(tokens).map(([key, secret]) => [
        key,
        createHash("sha256").update(checkId(secret)).digest("hex"),
      ]),
    );
    data.lines.forEach((item) => partyDish(item.dish));
    const party: Party = {
      ...data,
      revision: 0,
      mode: combined ? 2 : 0,
      deadline: Date.now() + 3600000,
      members: data.members.map((member) => ({ ...member, ready: false, revision: 0, seen: 0 })),
    };
    if (
      await transact<
        { party?: Party; applied: Record<string, string>; tokens: Record<string, string> },
        boolean
      >("party:" + id, { applied: {}, tokens: {} }, (room) => {
        if (room.party) return false;
        room.party = party;
        room.tokens = hashed;
        return true;
      })
    )
      migrated++;
  }
  console.log(`Imported ${migrated} parties.`);
}
migrate().catch(() => {
  console.error("Check the original room files and database connection.");
  process.exitCode = 1;
});
