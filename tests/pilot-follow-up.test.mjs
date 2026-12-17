import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("uses Johannesburg calendar dates across UTC midnight offsets", async () => {
  const mod = await import("../app/dashboard/pilot/task-timing.ts");
  const now = new Date("2026-12-17T22:15:00Z");
  assert.equal(mod.pilotTaskTiming("2026-12-17T21:59:59Z", now), "overdue");
  assert.equal(mod.pilotTaskTiming("2026-12-17T22:00:00Z", now), "today");
  assert.equal(mod.pilotTaskTiming("2026-12-18T21:59:59Z", now), "today");
  assert.equal(mod.pilotTaskTiming("2026-12-18T22:00:00Z", now), "later");
  assert.equal(mod.pilotTaskTiming("invalid", now), "later");
});

const pilot = readFileSync("app/dashboard/pilot/pilot.tsx", "utf8");
test("pilot links the Today due groups to Tasks and preserves the separate Wishlist", () => {
  assert.match(pilot, /go\(4, "overdue"\)/);
  assert.match(pilot, /go\(4, "today"\)/);
  assert.match(pilot, /Ready for follow-up/);
});
test("customer success actions use the saved record and wait for refresh recovery", () => {
  assert.match(pilot, /open\("Log activity", savedCustomer\)/);
  assert.match(pilot, /open\("Task", savedCustomer\)/);
  assert.match(pilot, /Saved\. Refresh the workspace before continuing\. Do not save again\./);
  assert.match(pilot, /savedCustomer && refreshNeeded/);
});
