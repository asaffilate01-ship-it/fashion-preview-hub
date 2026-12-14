import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {validateObservation,parseObservationRequest,observationEnabled} from "../lib/refund-observation.ts";
import {recordRefundObservation,listRefundObservations,loadObservationOrder} from "../db/refund-observations.ts";
import {reviewStripeRefunds,refundReviewSettings} from "../lib/refund-review.ts";
const now="2026-12-14T12:52:00.000Z",later="2026-12-14T12:52:01.000Z",actor="owner@example.test",order={id:"o1",orderNumber:"KAL-00000001",sessionId:"cs_test_abc123",currency:"gbp",total:10000,revision:"rev1",paymentStatus:"paid"};
const e={orderNumber:order.orderNumber,currency:"gbp",paidMinorUnits:10000,confirmedRefundMinorUnits:2500,pendingMinorUnits:1000,successfulCount:1,pendingCount:1,failedCount:0,canceledCount:0,state:"partial-confirmed",observedAt:now};
test("closed request, current test/live evidence and response size guard",async()=>{
 assert.equal(observationEnabled({}),false);assert.equal(validateObservation(order,e,"test",now),true);
 assert.throws(()=>validateObservation(order,e,"live",now));assert.throws(()=>validateObservation(order,{...e,observedAt:"2026-12-14T11:00:00Z"},"test",now));
 assert.throws(()=>validateObservation(order,{...e,confirmedRefundMinorUnits:10001},"test",now));
 assert.throws(()=>parseObservationRequest({orderNumber:order.orderNumber,note:"Verified current evidence",confirmed:true,amount:1}));
 const settings=refundReviewSettings({KALETHON_REFUND_RECONCILIATION_ENABLED:"true",KALETHON_STRIPE_REFUND_READ_KEY:"rk_test_readonly"});
 await assert.rejects(reviewStripeRefunds(order,settings,async()=>new Response("x".repeat(1048577))),/too large/);
});
test("actual SQL: immutable observations, stale order and timestamp checks, discrepancy and no local financial changes",async()=>{
 const sql=new DatabaseSync(":memory:");sql.exec("CREATE TABLE commerce_orders(id TEXT PRIMARY KEY,order_number TEXT,stripe_session_id TEXT,currency TEXT,total INTEGER,updated_at TEXT,payment_status TEXT)");
 sql.exec(readFileSync(new URL("../db/migrations/20261214_refund_observations.sql",import.meta.url),"utf8"));
 sql.prepare("INSERT INTO commerce_orders VALUES(?,?,?,?,?,?,?)").run(order.id,order.orderNumber,order.sessionId,order.currency,order.total,order.revision,order.paymentStatus);
 const db={prepare(q){const s=sql.prepare(q);const b=(a=[])=>({bind(...v){return b(v)},first:()=>s.get(...a)??null,all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})});return b();}};
 try{
 assert.deepEqual({...await loadObservationOrder(db,order.orderNumber)},order);
 const first=await recordRefundObservation(db,order,e,"test","Reviewed refund reference",actor,now);assert.equal(first.confirmedRefundMinorUnits,2500);assert.equal(first.discrepancy,false);
 assert.equal(await recordRefundObservation(db,order,e,"test","Duplicate observation",actor,now),null);
 const lower=await recordRefundObservation(db,order,{...e,confirmedRefundMinorUnits:1000,observedAt:later},"test","Provider amount lower",actor,later);
 assert.equal(lower.discrepancy,true);
 assert.equal((await listRefundObservations(db,order)).length,2);
 assert.throws(()=>sql.exec("DELETE FROM commerce_refund_observations"),/immutable/);
 sql.exec("UPDATE commerce_orders SET updated_at='rev2'");
 assert.equal(await recordRefundObservation(db,order,{...e,observedAt:"2026-12-14T12:52:02.000Z"},"test","Stale order",actor,later),null);
 assert.equal(sql.prepare("SELECT payment_status FROM commerce_orders").get().payment_status,"paid");
 assert.doesNotMatch(JSON.stringify(first),/cs_test|sessionId|order_id/);
 }finally{sql.close();}
});
test("bundled owner-only observation recording denies foreign origin and defaults off",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={})=>worker.fetch(new Request("http://localhost/api/admin/refund-observations",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json",...headers},body:"{}"}),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["ADMIN_EMAILS","FULFILMENT_EMAILS","KALETHON_REFUND_OBSERVATIONS_ENABLED"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{process.env.ADMIN_EMAILS=actor;process.env.FULFILMENT_EMAILS="packing@example.test";delete process.env.KALETHON_REFUND_OBSERVATIONS_ENABLED;assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":"packing@example.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":actor,Origin:"https://foreign.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":actor})).status,503);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
