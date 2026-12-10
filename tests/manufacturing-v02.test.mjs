import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {manufacturingSpecs,specRevision,factoryBrief} from "../lib/manufacturing-specs.ts";
import {measurementBlocks,measurementsForFamily,measurementCsv,braBands,leatherDimensions} from "../lib/manufacturing-measurements.ts";
import {kalethonDepartments} from "../lib/kalethon-departments.ts";
test("v0.2 matches the extracted 162-page PDF exactly for every graded table",()=>{
 assert.equal(specRevision,"0.2");
 assert.equal(manufacturingSpecs.length,73);
 assert.equal(measurementBlocks.length,59);
 const canonical=measurementBlocks.map(b=>[b.id,b.name,b.families,b.fit,b.tables.map(t=>[t.kind,t.headers,t.rows.map(([size,...values])=>[size,...values.map(v=>v===null?null:v*2)])])]);
 assert.equal(createHash("sha256").update(JSON.stringify(canonical)).digest("hex"),"aa4d444757d8ceb89c99bbe7c87a8e0392ab9f6309b26360f1b3a9cdcf874524");
 assert.equal(measurementBlocks.flatMap(b=>b.tables).reduce((sum,t)=>sum+t.rows.length,0),965);
 for(const b of measurementBlocks){
  assert.ok(b.families.every(id=>manufacturingSpecs.some(s=>s.id===id)));
  for(const t of b.tables){assert.ok(t.rows.every(row=>row.length===t.headers.length));assert.match(measurementCsv(b,t),/DRAFT prototype only/);}
 }
 for(const s of manufacturingSpecs.filter(s=>s.group==="Studio activewear")){assert.ok(measurementsForFamily(s.id).length);assert.ok(s.sewing&&s.quality);assert.ok(factoryBrief(s).includes(s.sewing));}
 assert.equal(measurementsForFamily("KL-A02")[0].tables[0].headers.includes("A Bust"),false);
 assert.equal(braBands.length,9);assert.equal(leatherDimensions.length,13);
 const studio=kalethonDepartments.find(d=>d.slug==="studio");
 assert.equal(studio.categories.flatMap(c=>c.products).length,10);
});
test("staff measurement library stays gated; public studio concepts are enquiry-only",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(path,headers={})=>worker.fetch(new Request("http://localhost"+path,{headers:{accept:"text/html",...headers}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
 const anon=await call("/admin/specifications/measurements");assert.ok(anon.status>=300&&anon.status<400);
 const oldP=process.env.PRODUCTION_EMAILS,oldF=process.env.FULFILMENT_EMAILS;
 try{
  process.env.PRODUCTION_EMAILS="factory@example.test";process.env.FULFILMENT_EMAILS="packing@example.test";
  const denied=await call("/admin/specifications/measurements",{"oai-authenticated-user-email":"packing@example.test"});assert.ok(denied.status>=300&&denied.status<400);
  const allowed=await call("/admin/specifications/measurements?block=BR2",{"oai-authenticated-user-email":"factory@example.test"});assert.equal(allowed.status,200);
  const html=await allowed.text();assert.match(html,/Adjustable support bra/);assert.match(html,/DRAFT/);assert.match(html.replace(/<!--.*?-->/g,""),/59 graded prototype blocks/);
 }finally{if(oldP===undefined)delete process.env.PRODUCTION_EMAILS;else process.env.PRODUCTION_EMAILS=oldP;if(oldF===undefined)delete process.env.FULFILMENT_EMAILS;else process.env.FULFILMENT_EMAILS=oldF;}
 const result=await call("/collections/studio");assert.equal(result.status,200);const html=await result.text();assert.match(html,/Studio sports bra/);assert.match(html,/Products are not yet available to purchase/);assert.doesNotMatch(html,/Add to bag/i);
 const search=await call("/search?q=contoured+yoga+tank");assert.equal(search.status,200);const searchHtml=await search.text();assert.match(searchHtml,/Specialist range enquiries/);assert.match(searchHtml,/Contoured yoga tank/);assert.match(searchHtml,/Concept \/ enquiry only/);
});
