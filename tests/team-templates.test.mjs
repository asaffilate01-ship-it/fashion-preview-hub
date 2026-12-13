import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {defaultTeamDesign,teamTemplateStyle,parseTeamTemplateCommand,applyTeamTemplate,teamTemplatesEnabled} from "../lib/team-designer.ts";
import {listTeamTemplates,saveTeamTemplate,deleteTeamTemplate} from "../db/team-templates.ts";
const a="a@example.test",b="b@example.test",now="2026-12-13T09:00:00Z",style=teamTemplateStyle({...defaultTeamDesign,teamName:"Secret club",playerName:"Private player",playerNumber:"99",quantity:40});
const env={KALETHON_CUSTOMER_ACCOUNTS_ENABLED:"true",KALETHON_CUSTOMER_GATEWAY_VERIFIED:"true",KALETHON_PRO_ACCOUNT_ENABLED:"true",KALETHON_TEAM_TEMPLATES_ENABLED:"true"};
test("template style is closed and strips names, numbers and roster data",()=>{
 assert.deepEqual(Object.keys(style).sort(),["pattern","primary","quantity","secondary","sport"]);
 assert.equal(teamTemplatesEnabled(env),true);assert.equal(teamTemplatesEnabled({...env,KALETHON_PRO_ACCOUNT_ENABLED:"false"}),false);
 assert.deepEqual(applyTeamTemplate(style),{...defaultTeamDesign,quantity:40});
 for(const bad of [{...style,playerName:"private"},{...style,roster:[]},{...style,quantity:2.5},{...style,primary:"other"},{...style,sport:"unknown"}])assert.throws(()=>parseTeamTemplateCommand({action:"save",style:bad}));
 assert.throws(()=>parseTeamTemplateCommand({action:"save",style,email:b}));
});
test("actual migration: scoped listing, exact retry, atomic cap and deletion",async()=>{
 const sql=new DatabaseSync(":memory:");const migration=readFileSync(new URL("../db/migrations/20261213_team_templates.sql",import.meta.url),"utf8");sql.exec(migration);sql.exec(migration);
 const db={prepare(q){const s=sql.prepare(q);const bind=(args=[])=>({bind(...v){return bind(v)},first:()=>s.get(...args)??null,all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})});return bind();}};
 try{
 assert.equal(await saveTeamTemplate(db,a,style,now),"saved");
 assert.equal(await saveTeamTemplate(db,a,style,now),"existing");
 assert.equal(await saveTeamTemplate(db,b,style,now),"saved");
 const first=(await listTeamTemplates(db,a))[0];
 assert.notEqual(first.id,(await listTeamTemplates(db,b))[0].id);
 await deleteTeamTemplate(db,b,first.id);
 assert.equal((await listTeamTemplates(db,a)).length,1);
 for(let n=1;n<=29;n++)assert.equal(await saveTeamTemplate(db,a,{...style,quantity:n},now),"saved");
 assert.equal(await saveTeamTemplate(db,a,{...style,quantity:31},now),"limit");
 assert.equal(await saveTeamTemplate(db,a,style,now),"existing");
 assert.equal((await listTeamTemplates(db,a)).length,30);
 assert.doesNotMatch(JSON.stringify(await listTeamTemplates(db,a)),/Secret club|Private player|example.test/);
 await deleteTeamTemplate(db,a,first.id);await deleteTeamTemplate(db,a,first.id);
 assert.equal((await listTeamTemplates(db,a)).length,29);
 assert.equal((await listTeamTemplates(db,b)).length,1);
 }finally{sql.close();}
});
test("bundled private template endpoints disabled by default and reject anonymous, foreign origin and smuggled owner",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(options={})=>worker.fetch(new Request("http://localhost/api/account/team-templates",options),{},{waitUntil(){},passThroughOnException(){}});
 const keys=[...Object.keys(env),"ADMIN_IDENTITY_PROVIDER"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{process.env.ADMIN_IDENTITY_PROVIDER="sites";delete process.env.KALETHON_TEAM_TEMPLATES_ENABLED;assert.equal((await call()).status,503);Object.assign(process.env,env);assert.equal((await call()).status,401);
 const h={"oai-authenticated-user-email":a,Origin:"http://localhost","Content-Type":"application/json"};
 assert.equal((await call({method:"POST",headers:{...h,Origin:"https://foreign.test"},body:"{}"})).status,403);
 assert.equal((await call({method:"POST",headers:h,body:JSON.stringify({action:"save",style,email:b})})).status,400);
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
