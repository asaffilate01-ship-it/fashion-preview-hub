import test from "node:test";
import assert from "node:assert/strict";
import {reviewBag} from "../lib/bag-review.ts";
test("bag checks each verified size independently and combines identical sizes",()=>{
 const product={sku:"KAL-P",id:"p",tracked:true,available:5,sizeAvailability:{S:1,M:4}};
 const line=(size,quantity)=>({sku:"KAL-P",size,quantity});
 assert.ok(reviewBag([line("S",1),line("M",4)],[product]).every(row=>!row.problem));
 assert.ok(reviewBag([line("S",1),line("S",1)],[product]).every(row=>row.problem));
 assert.ok(reviewBag([line("L",1)],[product])[0].problem);
});
test("size conversion is restricted to staff and maintenance mode",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={})=>worker.fetch(new Request("http://localhost/api/admin/size-stock",{method:"POST",headers:{"Content-Type":"application/json",Origin:"http://localhost",...headers},body:"{}"}),{},{waitUntil(){},passThroughOnException(){}});
 const saved={ADMIN_EMAILS:process.env.ADMIN_EMAILS,FULFILMENT_EMAILS:process.env.FULFILMENT_EMAILS,KALETHON_SIZE_CONVERSION_ENABLED:process.env.KALETHON_SIZE_CONVERSION_ENABLED};
 try{
  process.env.ADMIN_EMAILS="owner@example.test";process.env.FULFILMENT_EMAILS="packing@example.test";delete process.env.KALETHON_SIZE_CONVERSION_ENABLED;
  assert.equal((await call()).status,403);
  assert.equal((await call({"oai-authenticated-user-email":"packing@example.test"})).status,403);
  assert.equal((await call({"oai-authenticated-user-email":"owner@example.test",Origin:"https://untrusted.test"})).status,403);
  assert.equal((await call({"oai-authenticated-user-email":"owner@example.test"})).status,503);
 }finally{for(const [k,v] of Object.entries(saved)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
