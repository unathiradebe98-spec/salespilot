import assert from "node:assert/strict";
import {test} from "node:test";
import {RANKING_SUMMARY_LIMIT,CUSTOMER_CARD_BATCH,filterCustomers,byId} from "../app/dashboard/pilot/workspace-list-model";

test("summary and customer display limits are independent of the complete directory",()=>{
  const records=Array.from({length:1000},(_,i)=>({id:String(i),business_name:"Fictional "+i,phone:"000"+i}));
  assert.equal(RANKING_SUMMARY_LIMIT,8);
  assert.equal(CUSTOMER_CARD_BATCH,40);
  assert.equal(records.slice(0,CUSTOMER_CARD_BATCH).length,40);
  assert.equal(filterCustomers(records,"fictional 999")[0].id,"999");
  assert.equal(filterCustomers(records,"000999")[0].id,"999");
  assert.equal(filterCustomers(records,"").length,1000);
  assert.equal(byId(records).get("999"),records[999]);
  assert.equal(byId(records).get("missing"),undefined);
});
test("search matches original raw name-and-phone behavior without changing the directory",()=>{
  const records=[{id:"a",business_name:"Example Name",phone:"000 123"},{id:"b",business_name:"Other",phone:null}];
  assert.deepEqual(filterCustomers(records,"NAME 000"),[records[0]]);
  assert.deepEqual(filterCustomers(records,"other"),[records[1]]);
  assert.deepEqual(filterCustomers(records,"000123"),[]);
  assert.equal(records.length,2);
});
