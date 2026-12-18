import test from "node:test";
import assert from "node:assert/strict";
import * as q from "../quotes.mjs";

test("South African midnight and per-browser account keys", () => {
  assert.equal(q.sastDay(new Date("2026-12-18T21:59:59Z")), "2026-12-18");
  assert.equal(q.sastDay(new Date("2026-12-18T22:00:00Z")), "2026-12-19");
  assert.notEqual(q.storageKey("A"),q.storageKey("B"));
});
test("mixed topics, no Faith by default, and no repeats over 30 days", () => {
  let s=q.fresh(); const genres=new Set();
  for(let n=0;n<30;n++){
    let day=new Date(Date.UTC(2026,0,n+1)).toISOString().slice(0,10);
    s=q.assign(s,day); const quote=q.getQuote(s.days[day]?.id);
    assert.ok(quote);
    assert.notEqual(quote.topic,"faith");
    genres.add(quote.topic);
  }
  assert.equal(genres.size,2);
  assert.equal(new Set(Object.values(s.days).map(x=>x.id)).size,30);
});
test("first offer dismisses in future visits, but exact quote stays assigned",()=>{
  let s=q.assign(q.fresh(),"2026-12-18");let wanted=s.days["2026-12-18"].id;
  s=q.markOffered(s,"2026-12-18");
  assert.equal(q.assign(s,"2026-12-18").days["2026-12-18"].id,wanted);
  assert.equal(q.assign(s,"2026-12-18").days["2026-12-18"].offered,true);
});
test("save and votes are independent; two positive votes do not erase variety",()=>{
  let s=q.fresh(); s=q.flipSave(s,"sales-1");
  assert.equal(s.votes["sales-1"],undefined);
  s=q.setVote(s,"sales-1",1);s=q.setVote(s,"sales-2",1);
  const t=[];
  for(const d of ["2026-12-18","2026-12-19","2026-12-20"]){s=q.assign(s,d);t.push(q.getQuote(s.days[d].id).topic)}
  assert.deepEqual(t,["sales","sales","life"]);
  s=q.setVote(s,"sales-1",-1);assert.ok(s.saved["sales-1"]);
  s=q.setVote(s,"sales-1",0);assert.equal(s.votes["sales-1"],undefined);
});
test("disliked quotes excluded; opt-in and off switches honored",()=>{
  let s=q.fresh();s=q.setVote(s,"sales-1",-1);s=q.assign(s,"2026-12-18");
  assert.notEqual(s.days["2026-12-18"].id,"sales-1");
  s={...q.fresh(),topics:{sales:false,life:false,faith:true}};
  s=q.assign(s,"2026-12-18");assert.equal(q.getQuote(s.days["2026-12-18"].id).topic,"faith");
  assert.equal(q.assign({...s,enabled:false},"2026-12-19").days["2026-12-19"],undefined);
});
test("malformed storage resets safely",()=>assert.deepEqual(q.parse("broken"),q.fresh()));
