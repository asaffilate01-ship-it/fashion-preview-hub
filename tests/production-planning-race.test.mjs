import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import ts from "typescript";
import * as model from "../lib/production-planning.ts";
const id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",actor="production@example.test";
const source=readFileSync(new URL("../db/production-planning.ts",import.meta.url),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function fixture(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE commerce_production_plans(id TEXT PRIMARY KEY,quote_question_id TEXT,proof_id TEXT,status TEXT,version INT,supplier TEXT,target_date TEXT,notes TEXT,supplier_confirmed INT,technical_checked INT,commercial_checked INT,quality_checked INT,updated_by TEXT,updated_at TEXT);CREATE TABLE commerce_pro_proofs(id TEXT PRIMARY KEY,quote_question_id TEXT,version INT,status TEXT,artwork_path TEXT);CREATE TABLE commerce_production_events(id TEXT PRIMARY KEY,plan_id TEXT,action TEXT,actor TEXT,detail TEXT,created_at TEXT);");
 sql.prepare("INSERT INTO commerce_pro_proofs VALUES(?,?,?,?,?)").run("proof","q",1,"customer_approved","/approved.svg");
 sql.prepare("INSERT INTO commerce_production_plans VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,"q","proof","preproduction",3,"Factory","2099-01-01","",1,1,1,1,actor,"old");
 let beforeBatch=()=>{};
 const db={prepare(query){const s=sql.prepare(query);const bind=(a=[])=>({bind(...v){return bind(v)},first:()=>s.get(...a)??null,all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})});return bind();},batch(statements){beforeBatch();sql.exec("BEGIN");try{const result=statements.map(s=>s.run());sql.exec("COMMIT");return result;}catch(e){sql.exec("ROLLBACK");throw e;}}};
 const exports={};new Function("require","exports",js)(key=>key==="./bootstrap"?{ensureCommerceSchema:async()=>{}}:key==="@/lib/production-planning"?model:key==="cloudflare:workers"?{env:{DB:db}}:null,exports);
 return {sql,update:exports.updateProductionPlan,inject(fn){beforeBatch=fn;}};
}
const input={planId:id,expectedVersion:3,status:"ready_for_release",supplier:"Factory",targetDate:"2099-01-01",notes:"Reviewed",supplierConfirmed:true,technicalChecked:true,commercialChecked:true,qualityChecked:true};
test("proof superseded inside the write window blocks release and leaves no audit event",async()=>{
 const {sql,update,inject}=fixture();try{
 inject(()=>sql.prepare("INSERT INTO commerce_pro_proofs VALUES(?,?,?,?,?)").run("new-proof","q",2,"draft",""));
 await assert.rejects(update(input,actor),/approved artwork changed/);
 assert.equal(sql.prepare("SELECT status FROM commerce_production_plans").get().status,"preproduction");
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_production_events").get().n,0);
 }finally{sql.close();}
});
test("losing concurrent edit cannot create a misleading next-version event",async()=>{
 const {sql,update,inject}=fixture();try{
 inject(()=>sql.exec("UPDATE commerce_production_plans SET version=4,notes='winning update'"));
 await assert.rejects(update(input,actor),/approved artwork changed/);
 assert.equal(sql.prepare("SELECT notes FROM commerce_production_plans").get().notes,"winning update");
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_production_events").get().n,0);
 }finally{sql.close();}
});
test("matching proof and version commit exactly one planning event",async()=>{
 const {sql,update}=fixture();try{
 const saved=await update(input,actor);
 assert.equal(saved.version,4);assert.equal(saved.status,"ready_for_release");
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_production_events").get().n,1);
 await assert.rejects(update(input,actor),/changed elsewhere/);
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_production_events").get().n,1);
 }finally{sql.close();}
});
test("production mutation rejects foreign or missing origin and oversized body",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={},body="{}")=>worker.fetch(new Request("http://localhost/api/admin/production",{method:"POST",headers:{"Content-Type":"application/json","oai-authenticated-user-email":actor,...headers},body}),{},{waitUntil(){},passThroughOnException(){}});
 const old=process.env.PRODUCTION_EMAILS,site=process.env.SITE_URL;
 try{process.env.PRODUCTION_EMAILS=actor;delete process.env.SITE_URL;assert.equal((await call()).status,403);assert.equal((await call({Origin:"https://foreign.test"})).status,403);assert.equal((await call({Origin:"http://localhost"}," ".repeat(4001))).status,413);}
 finally{if(old===undefined)delete process.env.PRODUCTION_EMAILS;else process.env.PRODUCTION_EMAILS=old;if(site===undefined)delete process.env.SITE_URL;else process.env.SITE_URL=site;}
});
