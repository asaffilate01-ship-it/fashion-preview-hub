import test from "node:test";
import assert from "node:assert/strict";
import {refundReviewSettings,reviewStripeRefunds} from "../lib/refund-review.ts";
const order={orderNumber:"KAL-00000001",sessionId:"cs_test_order1",currency:"gbp",total:10000};
const settings=refundReviewSettings({KALETHON_REFUND_RECONCILIATION_ENABLED:"true",KALETHON_STRIPE_REFUND_READ_KEY:"rk_test_readonly"});
const session={object:"checkout.session",id:order.sessionId,mode:"payment",status:"complete",payment_status:"paid",currency:"gbp",amount_total:10000,livemode:false,payment_intent:"pi_order1"};
const refund=(id,status,amount)=>({object:"refund",id,payment_intent:"pi_order1",currency:"gbp",amount,status});
test("refund read uses restricted key, mode match, pagination, and successful amounts only",async()=>{
 assert.equal(refundReviewSettings({KALETHON_STRIPE_REFUND_READ_KEY:"rk_test_readonly"}),null);
 assert.equal(refundReviewSettings({KALETHON_REFUND_RECONCILIATION_ENABLED:"true",KALETHON_STRIPE_REFUND_READ_KEY:"sk_live_unsafe"}),null);
 const calls=[];
 const fetcher=async(url,options)=>{
 assert.equal(options.method,"GET");assert.equal(options.redirect,"error");assert.equal(options.headers.Authorization,"Bearer rk_test_readonly");calls.push(url);
 const u=new URL(url);assert.equal(u.origin,"https://api.stripe.com");
 if(u.pathname.includes("sessions"))return Response.json(session);
 assert.equal(u.searchParams.get("payment_intent"),"pi_order1");
 if(!u.searchParams.has("starting_after"))return Response.json({object:"list",data:[refund("re_first","succeeded",2500),refund("re_second","pending",1000)],has_more:true});
 assert.equal(u.searchParams.get("starting_after"),"re_second");
 return Response.json({object:"list",data:[refund("re_third","failed",5000),refund("re_fourth","canceled",3000)],has_more:false});
 };
 const result=await reviewStripeRefunds(order,settings,fetcher);
 assert.equal(result.confirmedRefundMinorUnits,2500);assert.equal(result.pendingMinorUnits,1000);assert.equal(result.state,"partial-confirmed");assert.equal(result.failedCount,1);assert.equal(result.canceledCount,1);assert.equal(calls.length,3);assert.doesNotMatch(JSON.stringify(result),/rk_test|pi_order|re_first|cs_test/);
});
test("wrong order, duplicate and excessive or incomplete provider evidence fail closed",async()=>{
 const read=(data,override={})=>async(url)=>Response.json(url.includes("/sessions/")?{...session,...override}:{object:"list",data,has_more:false});
 await assert.rejects(reviewStripeRefunds({...order,sessionId:"cs_live_order1"},settings,read([])));
 await assert.rejects(reviewStripeRefunds(order,settings,read([],{amount_total:1})));
 await assert.rejects(reviewStripeRefunds(order,settings,read([refund("re_one","succeeded",5000),refund("re_one","succeeded",5000)])));
 await assert.rejects(reviewStripeRefunds(order,settings,read([refund("re_one","succeeded",8000),refund("re_two","pending",3000)])));
 await assert.rejects(reviewStripeRefunds(order,settings,read([{...refund("re_one","succeeded",100),payment_intent:"pi_wrong"}])));
 await assert.rejects(reviewStripeRefunds(order,settings,read([refund("re_one","unknown",100)])));
 const full=await reviewStripeRefunds(order,settings,read([refund("re_one","succeeded",10000)]));assert.equal(full.state,"full-confirmed");
});
test("refund review denies anonymous and non-owner access, defaults off and rejects foreign origins",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={})=>worker.fetch(new Request("http://localhost/api/admin/refund-review",{method:"POST",headers:{"Content-Type":"application/json",Origin:"http://localhost",...headers},body:'{"orderNumber":"KAL-00000001"}'}),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["ADMIN_EMAILS","FULFILMENT_EMAILS","KALETHON_REFUND_RECONCILIATION_ENABLED"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{process.env.ADMIN_EMAILS="owner@example.test";process.env.FULFILMENT_EMAILS="packing@example.test";delete process.env.KALETHON_REFUND_RECONCILIATION_ENABLED;assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":"packing@example.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":"owner@example.test",Origin:"https://foreign.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":"owner@example.test"})).status,503);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
