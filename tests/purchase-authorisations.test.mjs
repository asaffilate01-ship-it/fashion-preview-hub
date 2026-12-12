import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {purchaseInput,purchasePins,purchaseReview,validatePurchaseQuantity} from "../lib/purchase-authorisations.ts";
import {listPurchaseRequests,submitPurchaseRequest,reviewPurchaseRequest} from "../db/purchase-authorisations.ts";
const now="2026-12-12T12:00:00Z",maker="production@example.test",reviewer="owner@example.test";
const costId="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",supplierId="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",sampleId="cccccccc-cccc-cccc-cccc-cccccccccccc";
const supplier={id:supplierId,kind:"supplier",version:3,status:"reviewed",details:{legalName:"Factory",factory:"Site",validUntil:"2027-01-31"}};
const sample={id:sampleId,version:4,status:"sample-approved",details:{supplier:"Factory",factory:"Site",model:"KAL-POLO-BONE",colourway:"Bone"}};
const cost={id:costId,version:2,kind:"costing",status:"reviewed",details:{supplierId,sampleId,_supplierVersion:"3",_sampleVersion:"4",quantity:"10",unitPence:"1200",toolingPence:"0",freightPence:"500",otherPence:"0",validUntil:"2027-01-31"}};
const raw={costingId:costId,costingVersion:2,deliveryBy:"2027-02-01",destinationRef:"Warehouse A",termsRef:"Terms-01",qualityRef:"QC-01",breakdown:[{label:"S",quantity:4},{label:"M",quantity:6}]};
test("purchase input validates balanced variants and current evidence",()=>{
 const pins=purchasePins(cost,supplier,sample,now);
 assert.equal(pins.totalPence,12500);assert.equal(pins.quantity,10);
 const input=purchaseInput(raw,now);assert.doesNotThrow(()=>validatePurchaseQuantity(input,pins));
 assert.throws(()=>purchaseInput({...raw,breakdown:[{label:"S",quantity:4},{label:"s",quantity:6}]},now));
 assert.throws(()=>validatePurchaseQuantity(purchaseInput({...raw,breakdown:[{label:"S",quantity:9}]},now),pins));
 assert.throws(()=>purchasePins(cost,{...supplier,version:4},sample,now));
 assert.throws(()=>purchasePins(cost,supplier,{...sample,status:"changes-requested"},now));
 assert.throws(()=>purchaseInput({...raw,deliveryBy:"2027-02-30"},now));
 assert.throws(()=>purchaseReview({decision:"approved",note:"short"}));
});
test("actual migration: uniqueness, independent review, stale dependency rejection and no inventory writes",async()=>{
 const sql=new DatabaseSync(":memory:");
 const db={prepare(query){const s=sql.prepare(query);const b=(args=[])=>({bind(...a){return b(a)},run:async()=>({meta:{changes:s.run(...args).changes}}),first:async()=>s.get(...args)??null,all:async()=>({results:s.all(...args)})});return b();}};
 try{
 sql.exec("CREATE TABLE commerce_factory_record_revisions(record_id TEXT,version INT,kind TEXT,status TEXT,details_json TEXT); CREATE TABLE commerce_manufacturing_sample_revisions(sample_id TEXT,version INT,status TEXT,details_json TEXT)");
 const addFactory=r=>sql.prepare("INSERT INTO commerce_factory_record_revisions VALUES (?,?,?,?,?)").run(r.id,r.version,r.kind,r.status,JSON.stringify(r.details));
 const addSample=r=>sql.prepare("INSERT INTO commerce_manufacturing_sample_revisions VALUES (?,?,?,?)").run(r.id,r.version,r.status,JSON.stringify(r.details));
 addFactory(cost);addFactory(supplier);addSample(sample);
 const migration=readFileSync(new URL("../db/migrations/20261212_purchase_authorisations.sql",import.meta.url),"utf8");
 sql.exec(migration);sql.exec(migration);
 const pins=purchasePins(cost,supplier,sample,now),input=purchaseInput(raw,now);
 const request=await submitPurchaseRequest(db,input,pins,maker,now);assert.equal(request.decision,null);
 await assert.rejects(submitPurchaseRequest(db,input,pins,maker,now),/already submitted/);
 const decision=purchaseReview({decision:"approved",note:"Reviewed source terms and variant plan"});
 await assert.rejects(reviewPurchaseRequest(db,request,decision,maker,now),/Independent/);
 const reviewed=await reviewPurchaseRequest(db,request,decision,reviewer,now);assert.equal(reviewed.decision,"approved");
 await assert.rejects(reviewPurchaseRequest(db,request,decision,reviewer,now),/Independent/);
 const nextCost={...cost,version:3};addFactory(nextCost);
 const next=await submitPurchaseRequest(db,purchaseInput({...raw,costingVersion:3},now),purchasePins(nextCost,supplier,sample,now),maker,now);
 addSample({...sample,version:5,status:"changes-requested"});
 await assert.rejects(reviewPurchaseRequest(db,next,decision,reviewer,now),/evidence changed/);
 const rejected=await reviewPurchaseRequest(db,next,purchaseReview({decision:"rejected",note:"Sample was withdrawn before approval"}),reviewer,now);
 assert.equal(rejected.decision,"rejected");assert.equal((await listPurchaseRequests(db)).length,2);
 assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='commerce_inventory'").get().n,0);
 }finally{sql.close();}
});
test("purchase endpoint rejects unauthorised and cross-origin requests before database access",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={},method="GET")=>worker.fetch(new Request("http://localhost/api/admin/purchase-authorisations",{method,headers:{...headers,...(method==="POST"?{"Content-Type":"application/json"}:{})},...(method==="POST"?{body:"{}"}:{})}),{},{waitUntil(){},passThroughOnException(){}});
 assert.equal((await call()).status,403);
 process.env.PRODUCTION_EMAILS=maker;process.env.MERCHANDISING_EMAILS="merch@example.test";
 try{assert.equal((await call({"oai-authenticated-user-email":"merch@example.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":maker,Origin:"https://untrusted.test"},"POST")).status,403);assert.equal((await call({"oai-authenticated-user-email":maker})).status,503);}
 finally{delete process.env.PRODUCTION_EMAILS;delete process.env.MERCHANDISING_EMAILS;}
});
