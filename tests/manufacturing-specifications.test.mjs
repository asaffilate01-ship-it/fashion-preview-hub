import test from "node:test";
import assert from "node:assert/strict";
import {manufacturingSpecs,stitchProfiles,specGroups,filterManufacturingSpecs,factoryBrief} from "../lib/manufacturing-specs.ts";
import {kalethonDepartments} from "../lib/kalethon-departments.ts";
test("factory specification coverage and identifiers are complete, draft and unique",()=>{
 assert.ok(manufacturingSpecs.length>=50);
 assert.equal(new Set(manufacturingSpecs.map(s=>s.id)).size,manufacturingSpecs.length);
 for(const group of specGroups)assert.ok(manufacturingSpecs.some(s=>s.group===group));
 for(const s of manufacturingSpecs){
  for(const k of ["id","name","fit","material","weight","construction","decoration","stage"])assert.ok(s[k].length>0);
  assert.ok(stitchProfiles[s.profile]);
  assert.match(s.stage,/Draft/);
  assert.match(factoryBrief(s),/DRAFT: no production or publication authorised/);
 }
 assert.ok(filterManufacturingSpecs("Leather goods","jacket").some(s=>s.id==="KL-LE07"));
 assert.ok(filterManufacturingSpecs("Combat equipment","boxing").length);
 assert.ok(filterManufacturingSpecs("Performance clothing","padel").length);
 assert.ok(kalethonDepartments.find(d=>d.slug==="leather").categories.some(c=>c.title==="Leather jackets"));
});
test("specification page denies unauthorised roles and leather jackets stay enquiry-only",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(path,headers={})=>worker.fetch(new Request("http://localhost"+path,{headers:{accept:"text/html",...headers}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
 const anon=await call("/admin/specifications");assert.ok(anon.status>=300&&anon.status<400);
 const old=process.env.PRODUCTION_EMAILS,oldF=process.env.FULFILMENT_EMAILS;
 try{
  process.env.PRODUCTION_EMAILS="factory@example.test";process.env.FULFILMENT_EMAILS="packer@example.test";
  const denied=await call("/admin/specifications",{"oai-authenticated-user-email":"packer@example.test"});assert.ok(denied.status>=300&&denied.status<400);
  const permitted=await call("/admin/specifications",{"oai-authenticated-user-email":"factory@example.test"});assert.equal(permitted.status,200);const html=await permitted.text();assert.match(html,/Manufacturing/);assert.match(html,/Pullover hoodie/);assert.match(html,/sampling and approval required/);
 }finally{if(old===undefined)delete process.env.PRODUCTION_EMAILS;else process.env.PRODUCTION_EMAILS=old;if(oldF===undefined)delete process.env.FULFILMENT_EMAILS;else process.env.FULFILMENT_EMAILS=oldF;}
 const leather=await call("/collections/leather");assert.equal(leather.status,200);const html=await leather.text();assert.match(html,/Leather jackets/);assert.match(html,/Products are not yet available to purchase/);assert.doesNotMatch(html,/Add to bag/i);
});
