import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {validateDetails,costingTotal,transitionRecord,qualifiedSupplier,costingPinsMatch,draftProcurementWorksheet} from "../lib/factory-operations.ts";
import {ensureFactorySchema,persistFactoryRecord,latestFactoryRecord,listFactoryRecords,factoryHistory,hasFailedLot} from "../db/factory-operations.ts";
const now="2026-12-10T10:00:00.000Z",actor="maker@example.test",reviewer="owner@example.test";
const supplier={legalName:"Example supplier",factory:"Site A",country:"PK",scope:"Apparel",registration:"reg-1",audit:"audit-1",traceability:"trace-1",compliance:"lab-1",quality:"qc-1",validUntil:"2027-12-10"};
const make=(kind,details)=>({id:crypto.randomUUID(),version:1,kind,status:"draft",details,createdBy:actor,actor,note:"draft",at:now});
const review=r=>transitionRecord(transitionRecord(r,"submit",{actor,production:true,reviewer:false,note:""},now),"review",{actor:reviewer,production:true,reviewer:true,note:"Actual evidence inspected"},now);
test("supplier evidence and expiry, independent reviews and integer costing",()=>{
 const s=make("supplier",validateDetails("supplier",supplier,now));
 const submitted=transitionRecord(s,"submit",{actor,production:true,reviewer:false,note:""},now);
 assert.throws(()=>transitionRecord(submitted,"review",{actor,production:true,reviewer:true,note:"self"},now),/independent/);
 const approved=review(s);
 assert.equal(qualifiedSupplier(approved,now),true);
 assert.equal(qualifiedSupplier(approved,"2028-01-01"),false);
 assert.throws(()=>validateDetails("supplier",{...supplier,validUntil:"2027-02-30"},now),/Valid-until/);
 assert.throws(()=>validateDetails("supplier",{...supplier,audit:""},now),/required fields/);
 const cost={supplierId:s.id,sampleId:crypto.randomUUID(),quantity:"100",unitPence:"1250",toolingPence:"5000",freightPence:"2500",otherPence:"0",quoteRef:"Q1",validUntil:"2027-01-01"};
 assert.deepEqual(costingTotal(validateDetails("costing",cost,now)),{qty:100,total:132500,unitEquivalent:1325});
 assert.throws(()=>validateDetails("costing",{...cost,quantity:"1.5"},now),/whole numbers/);
 assert.equal(qualifiedSupplier(transitionRecord(approved,"suspend",{actor:reviewer,production:true,reviewer:true,note:"audit lapsed"},now),now),false);
});
test("critical defects fail and failed inspection reviews record quarantine",()=>{
 const input={costingId:crypto.randomUUID(),lot:"LOT-1",received:"100",examined:"20",critical:"1",major:"0",minor:"0",report:"inspection-01",decision:"pass",plan:"approved plan"};
 assert.throws(()=>validateDetails("inspection",input,now),/Critical defects/);
 assert.throws(()=>validateDetails("inspection",{...input,decision:"fail",major:"20"},now),/Classify/);
 const r=make("inspection",validateDetails("inspection",{...input,decision:"fail"},now));
 assert.equal(review(r).status,"quarantined");
});
test("append-only D1 revisions and dependency version guard prevent stale writes",async()=>{
 const sql=new DatabaseSync(":memory:");
 const db={prepare(query){const s=sql.prepare(query);const b=(args=[])=>({bind(...a){return b(a)},run:async()=>({meta:{changes:s.run(...args).changes}}),first:async()=>s.get(...args)??null,all:async()=>({results:s.all(...args)})});return b();}};
 try{
  await ensureFactorySchema(db);const r=make("supplier",validateDetails("supplier",supplier,now));await persistFactoryRecord(db,r,0,[]);
  const submitted=transitionRecord(r,"submit",{actor,production:true,reviewer:false,note:""},now);await persistFactoryRecord(db,submitted,1,[]);
  await assert.rejects(persistFactoryRecord(db,submitted,1,[]),/changed/);
  const approved=review(r);await persistFactoryRecord(db,approved,2,[]);
  const child=make("costing",{});await assert.rejects(persistFactoryRecord(db,child,0,[{table:"factory",id:r.id,version:2}]),/changed/);
  assert.equal((await latestFactoryRecord(db,r.id)).status,"reviewed");assert.equal((await listFactoryRecords(db,"supplier")).length,1);assert.deepEqual((await factoryHistory(db,r.id)).map(x=>x.version),[3,2,1]);
 }finally{sql.close();}
});
test("factory API rejects anonymous, merchandising and cross-origin mutations",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const run=(headers={},method="GET")=>worker.fetch(new Request("http://localhost/api/admin/factory-operations?kind=supplier",{method,headers:{...headers,...(method==="POST"?{"Content-Type":"application/json"}:{})},...(method==="POST"?{body:'{"action":"create"}'}:{})}),{},{waitUntil(){},passThroughOnException(){}});
 const oldP=process.env.PRODUCTION_EMAILS,oldM=process.env.MERCHANDISING_EMAILS;
 try{process.env.PRODUCTION_EMAILS=actor;process.env.MERCHANDISING_EMAILS="merch@example.test";assert.equal((await run()).status,403);assert.equal((await run({"oai-authenticated-user-email":"merch@example.test"})).status,403);assert.equal((await run({"oai-authenticated-user-email":actor,Origin:"https://untrusted.test"},"POST")).status,403);}
 finally{if(oldP===undefined)delete process.env.PRODUCTION_EMAILS;else process.env.PRODUCTION_EMAILS=oldP;if(oldM===undefined)delete process.env.MERCHANDISING_EMAILS;else process.env.MERCHANDISING_EMAILS=oldM;}
});

test("failed lots block separate pass records atomically across costings for the same supplier",async()=>{
 const sql=new DatabaseSync(":memory:");
 const db={prepare(query){const s=sql.prepare(query);const b=(args=[])=>({bind(...a){return b(a)},run:async()=>({meta:{changes:s.run(...args).changes}}),first:async()=>s.get(...args)??null,all:async()=>({results:s.all(...args)})});return b();}};
 try{
  await ensureFactorySchema(db);
  const supplierId=crypto.randomUUID(),c=make("costing",{supplierId}),other=make("costing",{supplierId});
  await persistFactoryRecord(db,c,0,[]);await persistFactoryRecord(db,other,0,[]);
  await persistFactoryRecord(db,make("inspection",{costingId:c.id,lot:" LOT-A ",decision:"fail"}),0,[]);
  assert.equal(await hasFailedLot(db,supplierId,"lot-a"),true);
  const pass=make("inspection",{costingId:other.id,lot:"lot-a",decision:"pass",_supplierId:supplierId});
  await assert.rejects(persistFactoryRecord(db,pass,0,[]),/changed/);
  await persistFactoryRecord(db,{...pass,details:{...pass.details,lot:"lot-b"}},0,[]);
 }finally{sql.close();}
});
test("procurement export is a draft and requires exact current reviewed evidence pins",()=>{
 const v=review(make("supplier",validateDetails("supplier",supplier,now)));
 const sample={id:crypto.randomUUID(),version:3,status:"sample-approved",details:{supplier:v.details.legalName,factory:v.details.factory,model:"KAL-POLO-BONE",family:"KL-L05",colourway:"Bone",revision:"P1",block:"P-POLO",sizeSet:"XS–3XL",materialLot:"LOT",evidence:{bom:"BOM-1"}}};
 const cost=review(make("costing",{supplierId:v.id,sampleId:sample.id,_supplierVersion:String(v.version),_sampleVersion:String(sample.version),quantity:"10",unitPence:"1000",toolingPence:"0",freightPence:"0",otherPence:"0",quoteRef:"Q1",validUntil:"2027-01-01"}));
 assert.equal(costingPinsMatch(cost,v,sample),true);
 const text=draftProcurementWorksheet(cost,v,sample,now);assert.match(text,/NOT A PURCHASE ORDER/);assert.match(text,/100\.00 GBP/);
 assert.throws(()=>draftProcurementWorksheet(cost,v,{...sample,version:4},now),/current matching/);
 assert.throws(()=>draftProcurementWorksheet(cost,{...v,status:"suspended"},sample,now),/current matching/);
});
