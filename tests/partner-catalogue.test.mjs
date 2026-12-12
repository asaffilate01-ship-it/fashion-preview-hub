import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {divisions} from "../lib/kalethon-divisions.ts";
import {featuredProducts} from "../lib/featured-products.ts";
import {verifiedSizeStock} from "../lib/style-discovery.ts";
function load(path,deps){
 const source=readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};new Function("require","exports",js)(name=>deps[name],exports);return exports;
}
const auth=load("lib/partner-access.ts",{"./kalethon-divisions":{divisions}});
const logic=load("lib/partner-catalogue.ts",{"./kalethon-divisions":{divisions},"./style-discovery":{verifiedSizeStock}});
const secret="a".repeat(43),header="Bearer criclume."+secret;
test("partner authentication fails closed, validates configuration and enforces scope",async()=>{
 const client={id:"criclume",digest:await auth.tokenDigest(secret),scopes:["catalogue:read"],divisions:["performance"]};
 const env={KALETHON_PARTNER_API_ENABLED:"true",KALETHON_PARTNER_CLIENTS:JSON.stringify([client])};
 assert.deepEqual(await auth.authorizePartner({},header,"catalogue:read"),{ok:false,status:503});
 assert.deepEqual(await auth.authorizePartner(env,header,"catalogue:read"),{ok:true,clientId:"criclume",divisions:["performance"]});
 assert.equal((await auth.authorizePartner(env,header,"availability:read")).status,403);
 assert.equal((await auth.authorizePartner(env,"Bearer criclume."+"b".repeat(43),"catalogue:read")).status,401);
 assert.equal((await auth.authorizePartner(env,"Bearer unknown."+secret,"catalogue:read")).status,401);
 assert.equal(auth.parsePartnerConfiguration(JSON.stringify([client,client])),null);
 assert.equal(auth.parsePartnerConfiguration(JSON.stringify([{...client,divisions:["play"]}])),null);
 assert.equal(auth.parsePartnerConfiguration(JSON.stringify([{...client,token:secret}])),null);
});
const design=featuredProducts[0];
const item={id:"internal-id",sku:design.sku,slug:design.slug,name:"Published",category:"Polos",price:9000,available:2,tracked:true,cost:123,customerEmail:"never-export@example.test"};
test("catalogue is scoped, exact SKU/slug, duplicate-safe, and leaks no internal fields",()=>{
 const page=logic.partnerCatalogue(featuredProducts,[item],["performance"],null,null,20);
 assert.equal(page.items.length,1);
 assert.equal(page.items[0].priceMinorUnits,9000);
 assert.deepEqual(page.items[0].divisions,["performance"]);
 assert.doesNotMatch(JSON.stringify(page),/internal-id|never-export|cost|available/);
 assert.equal(logic.partnerCatalogue(featuredProducts,[item],["leather"],null,null,20).items.length,0);
 assert.equal(logic.partnerCatalogue(featuredProducts,[item,{...item}],["performance"],null,null,20).items.length,0);
 assert.equal(logic.partnerCatalogue(featuredProducts,[{...item,slug:"wrong"}],["performance"],null,null,20).items.length,0);
 assert.equal(logic.partnerCatalogue(featuredProducts,[{...item,price:-1}],["performance"],null,null,20).items.length,0);
 assert.equal(logic.partnerCatalogue(featuredProducts,[item],["performance"],null,item.sku,20).items.length,0);
});
test("availability does not infer exact sizes or share quantities",()=>{
 const pooled=logic.partnerAvailability(featuredProducts,[item],["performance"],design.sku);
 assert.equal(pooled.scope,"product_only");
 assert.ok(pooled.sizes.every(x=>x.state==="unverified"));
 const sizeAvailability=Object.fromEntries(design.sizes.map((s,i)=>[s,i===0?2:0]));
 const exact=logic.partnerAvailability(featuredProducts,[{...item,sizeAvailability}],["performance"],design.sku);
 assert.equal(exact.scope,"verified_size");
 assert.equal(exact.sizes[0].state,"available");
 assert.equal(exact.sizes[1].state,"sold_out");
 assert.ok(!Object.hasOwn(exact,"available"));
 assert.equal(logic.partnerAvailability(featuredProducts,[item],["leather"],design.sku),null);
 assert.equal(logic.divisionSummary(featuredProducts,null)[0].published,null);
 assert.equal(logic.divisionSummary(featuredProducts,[item]).find(x=>x.divisionId==="performance").published,1);
});
test("partner routes are disabled before DB use; division dashboard requires overview",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(path,headers={})=>worker.fetch(new Request("http://localhost"+path,{headers:{accept:"text/html",...headers}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
 for(const path of ["/api/v1/catalogue","/api/v1/availability?sku=KAL-POLO-BONE"]){const r=await call(path);assert.equal(r.status,503);assert.match(r.headers.get("cache-control"),/no-store/);}
 const anon=await call("/admin/divisions");assert.ok(anon.status>=300&&anon.status<400);
 process.env.ADMIN_EMAILS="owner@example.test";process.env.FULFILMENT_EMAILS="packing@example.test";
 try{
 const denied=await call("/admin/divisions",{"oai-authenticated-user-email":"packing@example.test"});assert.ok(denied.status>=300&&denied.status<400);
 const ok=await call("/admin/divisions",{"oai-authenticated-user-email":"owner@example.test"});assert.equal(ok.status,200);assert.match(await ok.text(),/Catalogue read unavailable/);
 }finally{delete process.env.ADMIN_EMAILS;delete process.env.FULFILMENT_EMAILS;}
});
