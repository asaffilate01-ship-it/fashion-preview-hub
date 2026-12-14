import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {readSchemaReadiness,schemaGroups} from "../db/schema-readiness.ts";
import {ensureCommerceSchema} from "../db/bootstrap.ts";
function fixture(){
 const sql=new DatabaseSync(":memory:"),queries=[];
 const db={prepare(q){queries.push(q);const s=sql.prepare(q);const b=(a=[])=>({bind(...v){return b(v)},all:()=>({results:s.all(...a),success:true}),run:()=>({meta:s.run(...a)})});return b();}};
 return {sql,db,queries};
}
test("all explicit migrations have a tested read-only object/column contract",async()=>{
 const {sql,db,queries}=fixture();try{
 const directory=new URL("../db/migrations/",import.meta.url);
 const files=readdirSync(directory).filter(x=>x.endsWith(".sql")).sort();
 assert.deepEqual(schemaGroups.filter(g=>g.source.startsWith("db/migrations/")).map(g=>g.source.slice("db/migrations/".length)).sort(),files);
 assert.equal((await readSchemaReadiness(db)).find(x=>x.id==="commerce").state,"missing");
 await ensureCommerceSchema(db);
 queries.length=0;
 for(const file of files)sql.exec(readFileSync(new URL(file,directory),"utf8"));
 const checks=await readSchemaReadiness(db);
 for(const g of checks.filter(x=>x.source.startsWith("db/migrations/")))assert.equal(g.state,"present",g.id);

 assert.ok(queries.every(q=>/^SELECT /.test(q)&&!q.includes("SELECT *")));
 assert.ok(queries.filter(q=>!q.includes("sqlite_master")).every(q=>q.endsWith(" LIMIT 0")));
 sql.exec("DROP TRIGGER commerce_launch_preference_update");
 const missing=await readSchemaReadiness(db);assert.equal(missing.find(x=>x.id==="account").state,"missing");
 sql.exec("ALTER TABLE commerce_ai_daily_admissions RENAME COLUMN admitted TO unexpected");
 assert.equal((await readSchemaReadiness(db)).find(x=>x.id==="ai").state,"drift");
 }finally{sql.close();}
});
test("binding failure is not zero or present",async()=>{
 assert.ok((await readSchemaReadiness(undefined)).every(x=>x.state==="unavailable"));
 assert.ok((await readSchemaReadiness({prepare(){throw Error("private detail");}})).every(x=>x.state==="unavailable"&&!x.detail.includes("private detail")));
});
test("schema preflight is owner only and missing binding is displayed honestly",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={})=>worker.fetch(new Request("http://localhost/admin/readiness/schema",{headers:{accept:"text/html",...headers}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
 const oldA=process.env.ADMIN_EMAILS,oldF=process.env.FULFILMENT_EMAILS;
 try{process.env.ADMIN_EMAILS="owner@example.test";process.env.FULFILMENT_EMAILS="packing@example.test";assert.ok((await call()).status>=300);assert.ok((await call({"oai-authenticated-user-email":"packing@example.test"})).status>=300);const r=await call({"oai-authenticated-user-email":"owner@example.test"});assert.equal(r.status,200);assert.match(await r.text(),/D1 binding unavailable/);}
 finally{if(oldA===undefined)delete process.env.ADMIN_EMAILS;else process.env.ADMIN_EMAILS=oldA;if(oldF===undefined)delete process.env.FULFILMENT_EMAILS;else process.env.FULFILMENT_EMAILS=oldF;}
});
