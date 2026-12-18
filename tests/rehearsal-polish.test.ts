import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import { QUOTES, emptyQuotes, todayFor, chooseQuote, markShown, reactTo, readQuotes } from "../lib/daily-quote";
import manifest from "../app/manifest";
test("manifest launches the real app and the packaged icons have the stated dimensions", () => {
  const m = manifest();
  assert.equal(m.start_url, "/");
  assert.equal(m.display,"standalone");
  assert.ok(m.icons);
  for (const ico of m.icons) {
    const png=readFileSync("public"+ico.src);
    const [w,h]=ico.sizes!.split("x").map(Number);
    assert.equal(png.readUInt32BE(16),w);
    assert.equal(png.readUInt32BE(20),h);
  }
  assert.ok(m.icons.some(i=>i.sizes==="192x192"));
  assert.ok(m.icons.some(i=>i.sizes==="512x512" && i.purpose==="maskable"));
});
test("offline worker caches only the public reconnect page and never an API response", async () => {
  const events = new Map<string, Function>();
  const calls: string[] = [];
  runInNewContext(readFileSync("public/sp-offline-worker.js","utf8"), {
    self: { location: {origin:"https://app.example"}, addEventListener: (type:string, cb:Function) => events.set(type,cb) },
    fetch: async () => { throw Error("offline"); },
    caches: { open: async () => ({add: async (url:string)=>calls.push(url)}), match: async (url:string)=>{ calls.push(url); return "offline"; }},
    URL, Response,
  });
  let work:Promise<unknown>|undefined;
  events.get("install")!({waitUntil: (p:Promise<unknown>)=>work=p});
  await work;
  assert.deepEqual(calls,["/sp-offline.html"]);
  const emit = (over:object) => {
    work=undefined;
    events.get("fetch")!({request:{url:"https://app.example/dashboard/pilot",method:"GET",mode:"navigate",...over},respondWith:(p:Promise<unknown>)=>work=p});
    return work;
  };
  assert.equal(emit({url:"https://app.example/api/test"}),undefined);
  assert.equal(emit({url:"https://another.example/"}),undefined);
  assert.equal(emit({mode:"cors"}),undefined);
  assert.equal(await emit({}), "offline");
  assert.deepEqual(calls,["/sp-offline.html","/sp-offline.html"]);
});
test("a quote only appears once per local day and continues with a fresh one", () => {
  const day="2026-12-18";
  const a=chooseQuote(emptyQuotes(),day,false,()=>0)!;
  assert.ok(a);
  const past=markShown(emptyQuotes(),day,a);
  assert.equal(chooseQuote(past,day,false,()=>0),null);
  assert.notEqual(chooseQuote(past,"2026-12-19",false,()=>0)?.id,a.id);
  assert.equal(todayFor(new Date(2026,11,18,23,59)),"2026-12-18");
});
test("only positive feedback prefers a topic; dislikes and no reaction do not", () => {
  const s=emptyQuotes(), q=QUOTES.find(q=>q.topic==="sales")!;
  const shown=markShown(s,"2026-12-18",q);
  const liked=reactTo(shown,q,"love");
  assert.equal(chooseQuote(liked,"2026-12-19",false,()=>0)?.topic,"sales");
  const bad=reactTo(shown,q,"dislike");
  assert.notEqual(chooseQuote(bad,"2026-12-19",false,()=>0)?.topic,"sales");
  assert.deepEqual(bad.weights,{});
  assert.deepEqual(shown.weights,{});
});
test("faith explicitly opted in, no accidental reading of malformed stored preferences", () => {
  assert.deepEqual(readQuotes("{bad"),emptyQuotes());
  const faithOnly = QUOTES.filter(q=>q.topic!=="faith").map(q=>q.id);
  const s={...emptyQuotes(),disliked:faithOnly};
  assert.equal(chooseQuote(s,"2026-12-19",false,()=>0),null);
  assert.equal(chooseQuote(s,"2026-12-19",true,()=>0)?.topic,"faith");
});
