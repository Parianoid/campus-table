import { test } from "node:test";
import assert from "node:assert/strict";
import { routes, marketStop } from "../src/lib/routing";
test("reorders pickups, aligns independent arrivals and rejects overloaded or late trips", () => {
  const hot = {
    ...marketStop,
    name: "Cafe",
    cold: false,
    prep: 20,
    lat: 19.104,
  };
  const [, sync, ride] = routes([hot, marketStop]);
  assert.equal(sync.timeline[0].arrive, sync.timeline[1].arrive);
  assert.equal(ride.sequence[0], "Instamart");
  assert.equal(ride.reason, "");
  assert.ok(routes([{ ...hot, load: 14 }, marketStop])[2].reason);
  assert.ok(routes([hot, { ...marketStop, prep: 90 }]).every((r) => r.reason));
  assert.ok(routes([hot, marketStop], 0, 1)[0].reason);
  assert.equal(
    routes(
      Array.from({ length: 7 }, (_, i) => ({ ...marketStop, name: String(i) })),
    )[2].sequence.length,
    7,
  );
});
