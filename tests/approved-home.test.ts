import assert from "node:assert/strict";
import { test } from "node:test";
import { dayForHome, dueToday, visitProgress, enabledApprovedHome } from "../app/dashboard/pilot/approved-home-model";
test("actual visit count is retained while its progress bar is bounded",()=>{
  assert.deepEqual(visitProgress(31,20),{visits:31,goal:20,percent:100});
  assert.deepEqual(visitProgress(0,20),{visits:0,goal:20,percent:0});
});
test("only due follow-ups count for the local South African day",()=>{
  assert.equal(dayForHome(new Date("2026-12-18T22:00:00Z")),"2026-12-19");
  const rows=[{due_at:"2026-12-18T21:59:59Z"},{due_at:"2026-12-18T22:00:00Z"},{due_at:"2026-12-19T22:00:00Z"},{due_at:"unknown"}];
  assert.deepEqual(dueToday(rows,"2026-12-19"),[rows[1]]);
});
test("signed-in original layout is default with explicit classic fallback",()=>{
  assert.equal(enabledApprovedHome(undefined,"original"),true);
  assert.equal(enabledApprovedHome("1",undefined),true);
  assert.equal(enabledApprovedHome("1","original"),true);
  assert.equal(enabledApprovedHome("0","original"),false);
  assert.equal(enabledApprovedHome("1","classic"),false);
});
