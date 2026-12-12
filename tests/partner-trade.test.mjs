import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {kalethonDepartments} from "../lib/kalethon-departments.ts";
import {parseTradeRequest,tradeEnabled,tradeDailyLimit,tradeSignature,verifyTradeSignature,partnerTradeStatus,parseTradeReview} from "../lib/partner-trade.ts";
import {receivePartnerTrade,findPartnerTrade,reviewPartnerTrade,listPartnerTrade} from "../db/partner-trade.ts";
const now="2026-12-12T21:24:00Z",ts=String(Math.floor(Date.parse(now)/1000)),token="criclume."+"a".repeat(43);
const raw={externalId:"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",department:"team-pro",category:"Team kits",product:"Cricket match whites",quantity:20,decoration:"embroidery",consentVersion:"partner-trade-v1",authorised:true};
test("closed request, exact catalogue and consent; signature binds bytes and time",async()=>{
 const r=parseTradeRequest(raw,kalethonDepartments);assert.equal(r.quantity,20);assert.equal(tradeEnabled({}),false);assert.equal(tradeDailyLimit({KALETHON_PARTNER_TRADE_DAILY_LIMIT:"101"}),null);
 for(const bad of [{...raw,email:"a@example.test"},{...raw,authorised:false},{...raw,quantity:"20"},{...raw,product:"Unknown"},{...raw,category:"Team services",product:"Club storefronts"}])assert.throws(()=>parseTradeRequest(bad,kalethonDepartments));
 const body=JSON.stringify(raw),signature="v1="+await tradeSignature(token,ts,body);
 assert.equal(await verifyTradeSignature("Bearer "+token,ts,signature,body,Date.parse(now)),true);
 assert.equal(await verifyTradeSignature("Bearer "+token,ts,signature,body+" ",Date.parse(now)),false);
 assert.equal(await verifyTradeSignature("Bearer "+token,ts,signature,body,Date.parse(now)+301000),false);
 assert.equal(await verifyTradeSignature("Bearer criclume."+"b".repeat(43),ts,signature,body,Date.parse(now)),false);
});
test("SQL idempotency, isolated partner reads, daily ceiling and immutable review",async()=>{
 const sql=new DatabaseSync(":memory:");const migration=readFileSync(new URL("../db/migrations/20261212_partner_trade.sql",import.meta.url),"utf8");sql.exec(migration);sql.exec(migration);
 const db={prepare(query){const s=sql.prepare(query);const b=(a=[])=>({bind(...v){return b(v)},first:()=>s.get(...a)??null,all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})});return b();}};
 try{
 const input=parseTradeRequest(raw,kalethonDepartments);
 const first=await receivePartnerTrade(db,"criclume","teams",input,1,now);assert.equal(first.kind,"created");
 assert.equal((await receivePartnerTrade(db,"criclume","teams",input,1,now)).kind,"duplicate");
 assert.equal((await receivePartnerTrade(db,"criclume","teams",{...input,quantity:21},1,now)).kind,"conflict");
 assert.equal((await receivePartnerTrade(db,"criclume","teams",{...input,externalId:"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"},1,now)).kind,"limited");
 assert.equal(await findPartnerTrade(db,"omniqora",input.externalId),null);
 assert.equal((await receivePartnerTrade(db,"omniqora","teams",input,1,now)).kind,"created");
 assert.equal(await reviewPartnerTrade(db,first.row.id,"follow-up","Reviewed partner reference","staff@example.test",now),true);
 assert.equal(await reviewPartnerTrade(db,first.row.id,"declined","Another review reference","staff@example.test",now),false);
 assert.equal((await findPartnerTrade(db,"omniqora",input.externalId)).status,"received");
 const status=partnerTradeStatus(await findPartnerTrade(db,"criclume",input.externalId));assert.equal(status.status,"follow-up");assert.doesNotMatch(JSON.stringify(status),/staff@example|Reviewed partner|partnerId/);
 assert.equal((await listPartnerTrade(db)).length,2);assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='commerce_orders'").get().n,0);
 assert.throws(()=>parseTradeReview({id:first.row.id,decision:"order",note:"Make a new order now"}));
 }finally{sql.close();}
});
test("bundled routes reject browser access, disabled feature, absent credentials and non-trade staff",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(path,options={})=>worker.fetch(new Request("http://localhost"+path,options),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["KALETHON_PARTNER_API_ENABLED","KALETHON_PARTNER_TRADE_ENABLED","KALETHON_PARTNER_CLIENTS","TRADE_EMAILS","FULFILMENT_EMAILS"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{delete process.env.KALETHON_PARTNER_TRADE_ENABLED;
 assert.equal((await call("/api/v1/trade-requests")).status,503);
 assert.equal((await call("/api/v1/trade-requests",{headers:{Origin:"https://other.test"}})).status,403);
 process.env.KALETHON_PARTNER_API_ENABLED="true";process.env.KALETHON_PARTNER_TRADE_ENABLED="true";process.env.KALETHON_PARTNER_CLIENTS=JSON.stringify([{id:"criclume",digest:"a".repeat(64),scopes:["trade:request"],divisions:["teams"]}]);
 assert.equal((await call("/api/v1/trade-requests?externalId="+raw.externalId)).status,401);
 process.env.TRADE_EMAILS="trade@example.test";process.env.FULFILMENT_EMAILS="packing@example.test";
 assert.equal((await call("/api/admin/partner-trade")).status,403);
 assert.equal((await call("/api/admin/partner-trade",{headers:{"oai-authenticated-user-email":"packing@example.test"}})).status,403);
 assert.equal((await call("/api/admin/partner-trade",{headers:{"oai-authenticated-user-email":"trade@example.test"}})).status,503);
 assert.equal((await call("/api/admin/partner-trade",{method:"POST",headers:{"oai-authenticated-user-email":"trade@example.test",Origin:"https://other.test","Content-Type":"application/json"},body:"{}"})).status,403);
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
