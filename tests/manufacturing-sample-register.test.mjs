import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {emptyDetails,evidenceFields,validateSampleDetails,transitionSample} from "../lib/manufacturing-sample-policy.ts";
import {ensureSampleSchema,createSample,appendSample,listSamples,sampleHistory,latestSample} from "../db/manufacturing-samples.ts";
const fixture={...emptyDetails,family:"KL-A01",model:"SAMPLE-1",supplier:"Example factory",revision:"P1",block:"BR1",colourway:"Bone",factory:"Example mill",sizeSet:"UK 6–24",materialLot:"LOT-01",evidence:Object.fromEntries(evidenceFields.map(([k])=>[k,k+"-01"]))};
const valid=x=>validateSampleDetails(x,["KL-A01","KL-E01"],f=>f==="KL-A01"?["BR1"]:[]);
function database(){
 const sqlite=new DatabaseSync(":memory:");
 const db={prepare(sql){const statement=sqlite.prepare(sql);const make=(values=[])=>({bind(...args){return make(args)},run:async()=>{const result=statement.run(...values);return {meta:{changes:result.changes}}},first:async()=>statement.get(...values)??null,all:async()=>({results:statement.all(...values)})});return make();}};
 return {db,close:()=>sqlite.close()};
}
test("sample policy rejects unrelated blocks, missing evidence, unauthorised or self review",()=>{
 assert.throws(()=>valid({...fixture,block:"P-HOOD"}),/block linked/);
 const draft={id:"sample",version:1,status:"draft",details:valid(fixture),actor:"maker@example.test",createdBy:"maker@example.test",at:"",note:""};
 assert.throws(()=>transitionSample(draft,"submit",{actor:"maker@example.test",production:true,reviewer:false,details:valid({...fixture,evidence:emptyDetails.evidence})}),/Complete evidence/);
 const submitted=transitionSample(draft,"submit",{actor:"maker@example.test",production:true,reviewer:false,details:draft.details});
 assert.throws(()=>transitionSample(submitted,"approve",{actor:"maker@example.test",production:true,reviewer:true,note:"checked"}),/independent/);
 assert.throws(()=>transitionSample(submitted,"approve",{actor:"other@example.test",production:true,reviewer:false,note:"checked"}),/independent/);
 const approved=transitionSample(submitted,"approve",{actor:"owner@example.test",production:false,reviewer:true,note:"Physical sample and evidence reviewed."});assert.equal(approved.status,"sample-approved");
 const revoked=transitionSample(approved,"revoke",{actor:"owner@example.test",production:false,reviewer:true,note:"Material lot withdrawn."});assert.equal(revoked.status,"changes-requested");
 assert.throws(()=>transitionSample(approved,"revoke",{actor:"maker@example.test",production:true,reviewer:true,note:"Self revoke"}),/independent/);
 assert.throws(()=>transitionSample(approved,"save",{actor:"maker@example.test",production:true,reviewer:false,details:draft.details}),/Only production/);
});
test("D1 append-only sample revisions preserve history and reject stale writes",async()=>{
 const {db,close}=database();
 try{await ensureSampleSchema(db);const first=await createSample(db,valid(fixture),"maker@example.test");const next=transitionSample(first,"submit",{actor:"maker@example.test",production:true,reviewer:false,details:first.details});await appendSample(db,next,1);await assert.rejects(appendSample(db,next,1),/Sample changed/);const approval=transitionSample(next,"approve",{actor:"owner@example.test",production:false,reviewer:true,note:"Reviewed physical sample"});await appendSample(db,approval,2);assert.equal((await latestSample(db,first.id)).status,"sample-approved");assert.equal((await listSamples(db)).length,1);assert.deepEqual((await sampleHistory(db,first.id)).map(s=>s.version),[3,2,1]);}finally{close();}
});
test("sample register API blocks anonymous and unauthorised writes and cross-origin requests",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={},method="GET")=>worker.fetch(new Request("http://localhost/api/admin/manufacturing-samples",{method,headers:{...headers,...(method==="POST"?{"Content-Type":"application/json"}:{})},...(method==="POST"?{body:'{"action":"create"}'}:{})}),{},{waitUntil(){},passThroughOnException(){}});
 const oldP=process.env.PRODUCTION_EMAILS,oldM=process.env.MERCHANDISING_EMAILS;
 try{process.env.PRODUCTION_EMAILS="maker@example.test";process.env.MERCHANDISING_EMAILS="merch@example.test";assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":"merch@example.test",Origin:"http://localhost"},"POST")).status,403);assert.equal((await call({"oai-authenticated-user-email":"maker@example.test",Origin:"https://evil.test"},"POST")).status,403);}finally{if(oldP===undefined)delete process.env.PRODUCTION_EMAILS;else process.env.PRODUCTION_EMAILS=oldP;if(oldM===undefined)delete process.env.MERCHANDISING_EMAILS;else process.env.MERCHANDISING_EMAILS=oldM;}
});
