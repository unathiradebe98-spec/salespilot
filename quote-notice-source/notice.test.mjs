import { test } from "node:test";
import assert from "node:assert/strict";
import { pick, getQuote, fresh, setVote } from "./notice-rules.mjs";
test("a disliked quote is not repeated and the next selection changes topic",()=>{
 let s=pick(fresh(),"2026-12-18",()=>0);const old=s.days["2026-12-18"].id;
 s=setVote(s,old,-1);s=pick(s,"2026-12-19");
 assert.notEqual(s.days["2026-12-19"].id,old);
 assert.notEqual(getQuote(s.days["2026-12-19"].id).topic,getQuote(old).topic);
});
test("love and like retain distinct local preference weights",()=>{
 assert.equal(setVote(fresh(),"sales-1",2).votes["sales-1"],2);
 assert.equal(setVote(fresh(),"sales-1",1).votes["sales-1"],1);
 assert.equal(setVote(fresh(),"sales-1",-1).votes["sales-1"],-1);
});
test("after a dislike, do not withhold every quote when only one topic is enabled",()=>{
 let s=pick({...fresh(),topics:{sales:true,life:false,faith:false}},"2026-12-18");const old=s.days["2026-12-18"].id;
 s=pick(setVote(s,old,-1),"2026-12-19");
 assert.notEqual(s.days["2026-12-19"].id,old);
});
test("cold-start and non-reactions pick randomly across eligible quotes",()=>{
 const day="2026-12-18";
 const first=pick(fresh(),day,()=>0);
 const other=pick(fresh(),day,()=>0.999);
 assert.notEqual(getQuote(first.days[day].id).topic,getQuote(other.days[day].id).topic);
 const second=pick(first,"2026-12-19",()=>0);
 // No previous reaction: either enabled topic remains in the pool.
 assert.equal(getQuote(second.days["2026-12-19"].id).topic,getQuote(first.days[day].id).topic);
 assert.notEqual(second.days["2026-12-19"].id,first.days[day].id);
});
test("one Love or Like starts personalization; a later dislike changes topic for the next day",()=>{
 for (const vote of [1,2]) {
   let s=pick(fresh(),"2026-12-18",()=>0);const id=s.days["2026-12-18"].id;
   s=setVote(s,id,vote);
   s=pick(s,"2026-12-19",()=>0.999);
   const next=s.days["2026-12-19"].id;
   assert.equal(getQuote(id).topic,getQuote(next).topic);
   s=pick(setVote(s,next,-1),"2026-12-20",()=>0.999);
   assert.notEqual(getQuote(s.days["2026-12-20"].id).topic,getQuote(next).topic);
 }
});
