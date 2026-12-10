import test from "node:test";
import assert from "node:assert/strict";
import {assessSizeStock,stockPlanCsv} from "../lib/size-stock-plan.ts";
const plan={sku:"KAL-POLO-BONE",sizes:["S","M","L"],onHand:5,reserved:0,rows:1};
test("reconciliation requires explicit balanced non-negative physical counts and no holds",()=>{
  assert.equal(assessSizeStock(plan,{S:"0",M:"2",L:"3"}).balanced,true);
  for(const counts of [{S:"",M:"2",L:"3"},{S:"0",M:"2",L:"4"},{S:"-1",M:"3",L:"3"},{S:"0",M:"2",L:"3",XL:"0"}])assert.equal(assessSizeStock(plan,counts).balanced,false);
  assert.equal(assessSizeStock({...plan,reserved:1},{S:"0",M:"2",L:"3"}).balanced,false);
  assert.equal(assessSizeStock({...plan,rows:2},{S:"0",M:"2",L:"3"}).balanced,false);
  assert.match(stockPlanCsv(plan,{S:"0",M:"2",L:"3"}),/KAL-POLO-BONE--M/);
  assert.throws(()=>stockPlanCsv(plan,{S:"0",M:"0",L:"0"}));
});
test("specialist search routes to quote without creating an offer; stock worksheet is staff-only",async()=>{
  const {default:worker}=await import("../dist/server/index.js");
  const call=(path,headers={})=>worker.fetch(new Request("http://localhost"+path,{headers:{accept:"text/html",...headers}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
  const search=await call("/search?q=cricket%20bats");
  assert.equal(search.status,200);
  const html=await search.text();
  assert.match(html,/Specialist range enquiries/);
  assert.match(html,/Concept \/ enquiry only/);
  assert.match(html,/Cricket bats/);
  const anonymous=await call("/admin/size-stock");
  assert.ok(anonymous.status>=300&&anonymous.status<400);
  process.env.FULFILMENT_EMAILS="packing@example.test";
  try{const denied=await call("/admin/size-stock",{"oai-authenticated-user-email":"packing@example.test"});assert.ok(denied.status>=300&&denied.status<400);}finally{delete process.env.FULFILMENT_EMAILS;}
});
