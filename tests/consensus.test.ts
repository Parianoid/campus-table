import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyCircle,
  consensus,
  match,
  initialChoice,
} from "../src/lib/consensus";
import { venues } from "../src/lib/venues";
import { day, oneDay } from "../src/lib/reserve";
const now = Date.now(),
  date = day(now + oneDay);
const people = ["Vegetarian", "Non-vegetarian", "Jain", "Vegetarian"].map(
  (diet, i) => ({
    ...initialChoice,
    name: ["Asha", "Dev", "Riya", "Maya"][i],
    max: [40000, 70000, 50000, 35000][i],
    diet,
  }),
);
const v = venues.find((x) => x.slug === "platform-seven")!;
test("Every guest must have a compatible portion after taxes and offers", () => {
  const result = match(v, people, date, now);
  assert.ok(result.shares);
  assert.equal(
    result.shares.reduce((a, x, i) => {
      assert.ok(x.amount <= people[i].max);
      return a + x.amount;
    }, 0),
    result.total,
  );
  assert.match(result.shares[2].dish, /Jain/);
  assert.match(result.shares[1].dish, /chicken/i);
  for (const patch of [
    { max: 100 },
    { from: "10:00", until: "12:00" },
    { km: 1, area: "Thane" },
  ]) {
    assert.ok(
      match(v, [...people.slice(0, 3), { ...people[3], ...patch }], date, now)
        .reason,
    );
  }
  assert.match(
    match(
      v,
      [
        { ...people[0], zone: "Window" },
        { ...people[1], zone: "Outdoor" },
      ],
      date,
      now,
    ).reason ?? "",
    /seating/,
  );
});
test("Private limits, host controls, stale ranking protection and changes in compatibility", () => {
  const s = emptyCircle();
  people.forEach((choice, i) =>
    consensus(
      s,
      choice.name,
      { action: i ? "join" : "create", choice, date },
      now,
      {},
    ),
  );
  const read = () => consensus(s, "Asha", { action: "read" }, now, {});
  const view = read();
  assert.equal(view.preview, false);
  assert.ok(!JSON.stringify(view.members).includes("max"));
  assert.equal(JSON.stringify(view).match(/"max":/g)?.length, 1);
  assert.deepEqual(consensus(s, "guest", { action: "read" }, now, {}), {
    preview: true,
    count: 4,
    date,
  });
  const vote = { action: "vote", votes: [v.slug], revision: 0 };
  consensus(s, "Riya", vote, now, {});
  assert.throws(() => consensus(s, "Riya", vote, now, {}));
  assert.equal(read().matches?.[0].slug, v.slug);
  const select = { action: "select", slug: v.slug, revision: s.revision };
  assert.throws(() => consensus(s, "Riya", select, now, {}));
  consensus(s, "Asha", select, now, {});
  assert.equal(s.chosen, v.slug);
  consensus(
    s,
    "Dev",
    { action: "edit", choice: { ...people[1], max: 100 }, revision: 0 },
    now,
    {},
  );
  assert.equal(read().matches?.length, 0);
  assert.equal(s.chosen, "");
});
