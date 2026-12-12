import test from "node:test";
import assert from "node:assert/strict";
import {releaseChecks} from "../lib/product-release-evidence.ts";
const now="2026-12-10T10:00:00.000Z";
const product={id:"p",sku:"KAL-POLO-BONE",slug:"court-polo-bone",name:"Court Polo",active:1,tracked:1,inventoryRows:8,sizeRows:7,available:6};
const sample={id:"s",version:3,status:"sample-approved",details:{family:"KL-L05",model:"KAL-POLO-BONE",colourway:"Bone",supplier:"Supplier",factory:"Site A"}};
const supplier={id:"v",version:3,kind:"supplier",status:"reviewed",details:{legalName:"Supplier",factory:"Site A",validUntil:"2027-12-10"}};
const costing={id:"c",version:3,kind:"costing",status:"reviewed",details:{supplierId:"v",sampleId:"s",_supplierVersion:"3",_sampleVersion:"3",validUntil:"2027-01-01"}};
const inspection={id:"i",kind:"inspection",status:"reviewed",details:{costingId:"c",_costingVersion:"3",_supplierId:"v",decision:"pass",critical:"0"}};
const base={product,sample,supplier,costing,inspection,designColour:"Bone",knownFamily:true};
const state=(d,name)=>releaseChecks(d,now).find(c=>c.name===name).state;
test("release evidence must match SKU, factory, linked current cost and passed inspection",()=>{
 assert.equal(state(base,"Lot inspection"),"matched");
 assert.equal(state(base,"Final release decision"),"manual");
 assert.equal(state({...base,sample:{...sample,details:{...sample.details,model:"OTHER"}}},"Physical sample"),"blocked");
 assert.equal(state({...base,designColour:"Navy"},"Colourway"),"blocked");
 assert.equal(state({...base,supplier:{...supplier,status:"suspended"}},"Procurement costing"),"blocked");
 assert.equal(state({...base,costing:{...costing,details:{...costing.details,sampleId:"other"}}},"Lot inspection"),"blocked");
 assert.equal(state({...base,inspection:{...inspection,status:"quarantined"}},"Lot inspection"),"blocked");
 assert.equal(state({...base,lotBlocked:true},"Lot inspection"),"blocked");
 assert.equal(state({...base,sample:{...sample,version:4}},"Procurement costing"),"blocked");
 assert.equal(state({...base,sample:{...sample,details:{...sample.details,family:"KL-E01"}}},"Physical sample"),"blocked");
 assert.equal(state({...base,product:{...product,sizeRows:0}},"Physical inventory"),"attention");
 assert.equal(releaseChecks({...base,product:null},now)[0].state,"blocked");
});
test("product release route denies anonymous and production-only users",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const request=(headers={})=>worker.fetch(new Request("http://localhost/api/admin/product-release",{headers}),{},{waitUntil(){},passThroughOnException(){}});
 const old=process.env.PRODUCTION_EMAILS;
 try{process.env.PRODUCTION_EMAILS="factory@example.test";assert.equal((await request()).status,403);assert.equal((await request({"oai-authenticated-user-email":"factory@example.test"})).status,403);}
 finally{if(old===undefined)delete process.env.PRODUCTION_EMAILS;else process.env.PRODUCTION_EMAILS=old;}
});
