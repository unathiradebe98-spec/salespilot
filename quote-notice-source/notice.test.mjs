import { test } from "node:test";
import assert from "node:assert/strict";
import { pick, nextVote, getQuote, fresh, setVote } from "./notice-rules.mjs";
test("a disliked quote is not repeated and the next selection changes topic",()=>{
 let s=pick(fresh(),"2026-12-18");const old=s.days["2026-12-18"].id;
 s=setVote(s,old,-1);s=pick(s,"2026-12-19");
 assert.notEqual(s.days["2026-12-19"].id,old);
 assert.notEqual(getQuote(s.days["2026-12-19"].id).topic,getQuote(old).topic);
});
test("love is a stronger positive signal, dislike is negative, repeats undo",()=>{
 assert.equal(nextVote(0,2),2);
 assert.equal(nextVote(0,1),1);
 assert.equal(nextVote(0,-1),-1);
 assert.equal(nextVote(-1,-1),0);
});
test("after a dislike, do not withhold every quote when only one topic is enabled",()=>{
 let s=pick({...fresh(),topics:{sales:true,life:false,faith:false}},"2026-12-18");const old=s.days["2026-12-18"].id;
 s=pick(setVote(s,old,-1),"2026-12-19");
 assert.notEqual(s.days["2026-12-19"].id,old);
});
