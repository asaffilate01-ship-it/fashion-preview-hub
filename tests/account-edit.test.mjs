import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {editPilotEnabled,parseEditCommand,mergeAccountEdit,ACCOUNT_EDIT_CONSENT_VERSION} from "../lib/account-edit-policy.ts";
import {readAccountEdit,writeAccountEdit} from "../db/account-edit.ts";
const flags={KALETHON_CUSTOMER_ACCOUNTS_ENABLED:"true",KALETHON_CUSTOMER_GATEWAY_VERIFIED:"true",KALETHON_ACCOUNT_EDIT_ENABLED:"true"};
const known=new Set(["polo","hoodie"]),now="2026-12-12T17:11:00Z";
test("explicit account edit and separate consent validation",()=>{
 assert.equal(editPilotEnabled(flags),true);assert.equal(editPilotEnabled({...flags,KALETHON_ACCOUNT_EDIT_ENABLED:"false"}),false);assert.equal(editPilotEnabled({...flags,ADMIN_IDENTITY_PROVIDER:"cloudflare-access"}),false);
 assert.throws(()=>parseEditCommand({action:"edit",revision:0,slugs:["polo","polo"]},known));
 assert.throws(()=>parseEditCommand({action:"edit",revision:0,slugs:["unknown"]},known));
 assert.throws(()=>parseEditCommand({action:"edit",revision:0,slugs:[],email:"other@example.test"},known));
 assert.throws(()=>parseEditCommand({action:"launch",revision:0,optedIn:true,consentVersion:"old"},known));
 assert.deepEqual(mergeAccountEdit(["polo"],["polo","hoodie","unknown"],known),["polo","hoodie"]);
});
test("actual SQL migration: isolation, optimistic edits and auditable withdrawal even on stale device",async()=>{
 const sql=new DatabaseSync(":memory:");const migration=readFileSync(new URL("../db/migrations/20261212_account_edit.sql",import.meta.url),"utf8");sql.exec(migration);sql.exec(migration);
 const db={prepare(query){const s=sql.prepare(query);const b=(args=[])=>({bind(...a){return b(a)},run:async()=>({meta:{changes:s.run(...args).changes}}),first:async()=>s.get(...args)??null});return b();}};
 const a="a@example.test",b="b@example.test",edit=(revision,slugs)=>parseEditCommand({action:"edit",revision,slugs},known),launch=(revision,optedIn)=>parseEditCommand({action:"launch",revision,optedIn,consentVersion:ACCOUNT_EDIT_CONSENT_VERSION},known);
 try{
 assert.deepEqual(await readAccountEdit(db,a,known),{edit:{revision:0,slugs:[]},launch:{revision:0,optedIn:false,updatedAt:null}});
 assert.equal(await writeAccountEdit(db,a,edit(0,["polo"]),now),true);
 assert.equal(await writeAccountEdit(db,a,edit(0,["hoodie"]),now),false);
 assert.equal(await writeAccountEdit(db,b,edit(0,["hoodie"]),now),true);
 assert.equal(await writeAccountEdit(db,a,launch(0,true),now),true);
 assert.equal(await writeAccountEdit(db,a,edit(1,[]),now),true);
 assert.equal((await readAccountEdit(db,a,known)).launch.optedIn,true);
 assert.equal(await writeAccountEdit(db,a,launch(0,false),now),true);
 assert.equal(await writeAccountEdit(db,a,launch(1,true),now),false);
 assert.deepEqual((await readAccountEdit(db,b,known)).edit.slugs,["hoodie"]);
 assert.equal((await readAccountEdit(db,b,known)).launch.optedIn,false);
 assert.deepEqual((await readAccountEdit(db,a,known)).edit.slugs,[]);
 assert.deepEqual(sql.prepare("SELECT opted_in FROM commerce_launch_preference_events WHERE customer_email=? ORDER BY revision").all(a).map(r=>r.opted_in),[1,0]);
 assert.doesNotMatch(JSON.stringify(await readAccountEdit(db,b,known)),/example.test/);
 }finally{sql.close();}
});
test("private edit API defaults off, rejects unauthenticated or cross-origin mutation",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(options={})=>worker.fetch(new Request("http://localhost/api/account/edit",options),{},{waitUntil(){},passThroughOnException(){}});
 const keys=[...Object.keys(flags),"ADMIN_IDENTITY_PROVIDER"],previous=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
 for(const k of Object.keys(flags))delete process.env[k];process.env.ADMIN_IDENTITY_PROVIDER="sites";
 const off=await call({headers:{"oai-authenticated-user-email":"a@example.test"}});assert.equal(off.status,503);assert.match(off.headers.get("cache-control"),/no-store/);
 Object.assign(process.env,flags);
 assert.equal((await call()).status,401);
 assert.equal((await call({method:"POST",headers:{"oai-authenticated-user-email":"a@example.test",Origin:"https://foreign.test","Content-Type":"application/json"},body:"{}"})).status,403);
 const bad=await call({method:"POST",headers:{"oai-authenticated-user-email":"a@example.test",Origin:"http://localhost","Content-Type":"application/json"},body:'{"action":"edit","revision":0,"slugs":[],"email":"b@example.test"}'});assert.equal(bad.status,400);
 }finally{for(const [k,v] of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
