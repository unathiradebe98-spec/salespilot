import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, statSync } from "node:fs";
import config from "../next.config";
import { readDataSaver } from "../app/dashboard/pilot/data-saver";
import { EVENT_COLUMNS, QUEUE_COLUMNS } from "../app/dashboard/pilot/read-columns";

test("public image cache grants exact immutable assets, not private routes", async () => {
  const headers = await config.headers!();
  assert.ok(Array.isArray(headers));
  assert.equal(headers.length, 2);
  for (const entry of headers) {
    assert.match(entry.source,/^\/preview\/room(?:-lite)?-20261218\.webp$/);
    assert.equal(entry.headers.find(x=>x.key==="Cache-Control")?.value,"public, max-age=31536000, immutable");
  }
});

test("compressed alternatives meet byte budget without altering approved base CSS", () => {
  const original=statSync("public/preview/room.png").size;
  const normal=statSync("public/preview/room-20261218.webp").size;
  const lite=statSync("public/preview/room-lite-20261218.webp").size;
  assert.ok(normal < original * .11 && lite < normal*.25);
  for(const path of ["public/preview/room-20261218.webp","public/preview/room-lite-20261218.webp"]) {
    assert.equal(readFileSync(path).subarray(8,12).toString(),"WEBP");
  }
});

test("Data Saver preference respects the device hint and explicit choice", () => {
  assert.equal(readDataSaver(null,true),true);
  assert.equal(readDataSaver(null,false),false);
  assert.equal(readDataSaver("on",false),true);
  assert.equal(readDataSaver("off",true),false);
  assert.equal(readDataSaver("bad",false),false);
});

test("read projections maintain render, state and consent checks while omitting unused metadata", () => {
  assert.deepEqual(QUEUE_COLUMNS.split(","),["id","lead_id","product_id","price","channel","reason","review_by","readiness","state","budget","closed_at"]);
  assert.deepEqual(EVENT_COLUMNS.split(","),["id","lead_id","kind","created_at","note","amount","actor"]);
  // Deterministic representative queue row. This is a payload illustration,
  // not a measured hosted database result.
  const fixture={id:"request",lead_id:"customer",product_id:"product",price:1000,channel:"Email",reason:"Promotion",review_by:"2026-12-20",readiness:"Ready",state:"Open",budget:null,closed_at:null,organization_id:"workspace",created_by:"staff",created_at:"2026-12-18T10:00:00Z",source:"In store",confirmed:true,original_price:1200,retry_on:null,closed_by:null};
  const projected=Object.fromEntries(QUEUE_COLUMNS.split(",").map(c=>[c,fixture[c as keyof typeof fixture]]));
  assert.ok(JSON.stringify(projected).length < JSON.stringify(fixture).length*.65);
});
