import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {receiptInput,countReview,receiptState} from "../lib/warehouse-receipts.ts";
import {ensureReceiptSchema,recordReceipt,recordCountReview,listReceipts,getReceipt} from "../db/warehouse-receipts.ts";
const costingId="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",now="2026-12-11T12:00:00.000Z",maker="factory@example.test",reviewer="owner@example.test";
const input={costingId,deliveryRef:"DN-01",lineRef:"1",lot:"LOT-A",location:"Held bin 1",quantity:8,reportRef:"DOC-01"};
const link={supplierId:"supplier",sampleId:"sample",sampleVersion:3,model:"KAL-POLO-BONE",planned:10,costingVersion:3};
test("arrival and independent count reject invalid quantity or absent evidence",()=>{
 assert.deepEqual(receiptInput(input),input);
 for(const bad of [0,-1,1.2,"1",100001])assert.throws(()=>receiptInput({...input,quantity:bad}));
 assert.throws(()=>receiptInput({...input,lot:""}));
 assert.throws(()=>countReview({counted:1,damaged:2,note:"Evidence reference"}));
 assert.throws(()=>countReview({counted:8,damaged:0,note:"short"}));
});
test("delivery lines are unique, overdelivery is visible, counts are independent and every receipt is held",async()=>{
 const sql=new DatabaseSync(":memory:");
 const db={prepare(query){const s=sql.prepare(query);const b=(args=[])=>({bind(...a){return b(a)},run:async()=>({meta:{changes:s.run(...args).changes}}),first:async()=>s.get(...args)??null,all:async()=>({results:s.all(...args)})});return b();}};
 try{
  sql.exec("CREATE TABLE commerce_factory_record_revisions(record_id TEXT,version INT,kind TEXT,status TEXT,details_json TEXT); CREATE TABLE commerce_manufacturing_sample_revisions(sample_id TEXT,version INT,status TEXT,details_json TEXT)");
  sql.prepare("INSERT INTO commerce_factory_record_revisions VALUES (?,?,?,?,?)").run(costingId,3,"costing","reviewed",JSON.stringify({supplierId:link.supplierId,sampleId:link.sampleId,quantity:"10",_sampleVersion:"3"}));
  sql.prepare("INSERT INTO commerce_manufacturing_sample_revisions VALUES (?,?,?,?)").run(link.sampleId,3,"sample-approved",JSON.stringify({model:link.model}));
  sql.prepare("INSERT INTO commerce_manufacturing_sample_revisions VALUES (?,?,?,?)").run(link.sampleId,4,"changes-requested",JSON.stringify({model:"Different model"}));
  await ensureReceiptSchema(db);
  await assert.rejects(recordReceipt(db,receiptInput(input),{...link,model:"Different model"},maker,now),/changed/);
  const r=await recordReceipt(db,receiptInput(input),link,maker,now);assert.equal(r.model,link.model);assert.equal(r.sampleVersion,3);assert.match(receiptState(r),/pending.*held/);
  await assert.rejects(recordReceipt(db,receiptInput({...input,deliveryRef:"dn-01"}),link,maker,now),/already recorded/);
  await assert.rejects(recordReceipt(db,receiptInput({...input,lineRef:"2"}),{...link,costingVersion:2},maker,now),/changed/);
  const verified={counted:8,damaged:0,note:"Checked physical packing list"};
  await assert.rejects(recordCountReview(db,r.id,verified,maker,now),/Independent/);
  const done=await recordCountReview(db,r.id,countReview(verified),reviewer,now);assert.equal(receiptState(done),"Count confirmed · held");
  await assert.rejects(recordCountReview(db,r.id,verified,reviewer,now),/already reviewed/);
  await recordReceipt(db,receiptInput({...input,lineRef:"2",quantity:4}),link,maker,now);
  assert.equal((await listReceipts(db)).length,2);assert.equal((await getReceipt(db,r.id)).totalReported,12);assert.equal(receiptState(await getReceipt(db,r.id)),"Discrepancy recorded · held");
  assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='commerce_inventory'").get().n,0);
 }finally{sql.close();}
});
test("receiving endpoints deny anonymous and non-production accounts",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const run=(headers={},method="GET")=>worker.fetch(new Request("http://localhost/api/admin/warehouse-receipts",{method,headers:{...headers,...(method==="POST"?{"Content-Type":"application/json"}:{})},...(method==="POST"?{body:"{}"}:{})}),{},{waitUntil(){},passThroughOnException(){}});
 const oldP=process.env.PRODUCTION_EMAILS,oldM=process.env.MERCHANDISING_EMAILS;
 try{process.env.PRODUCTION_EMAILS=maker;process.env.MERCHANDISING_EMAILS="merch@example.test";assert.equal((await run()).status,403);assert.equal((await run({"oai-authenticated-user-email":"merch@example.test"})).status,403);assert.equal((await run({"oai-authenticated-user-email":maker,Origin:"https://untrusted.test"},"POST")).status,403);}
 finally{if(oldP===undefined)delete process.env.PRODUCTION_EMAILS;else process.env.PRODUCTION_EMAILS=oldP;if(oldM===undefined)delete process.env.MERCHANDISING_EMAILS;else process.env.MERCHANDISING_EMAILS=oldM;}
});
