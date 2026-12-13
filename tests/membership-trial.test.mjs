import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {membershipEnabled,pointsRate,parseMemberCommand,trialCredit,validatePointEvidence,membershipVersion} from "../lib/membership-policy.ts";
import {readMembership,changeMembership,loadPointOrder,creditTrialPoints,reverseTrialPoints} from "../db/membership.ts";
const now="2026-12-13T09:00:00.000Z",join="2026-12-13T08:00:00.000Z",a="a@example.test",b="b@example.test",actor="owner@example.test";
const command=(active,revision)=>parseMemberCommand({active,revision,version:membershipVersion});
const flags={KALETHON_CUSTOMER_ACCOUNTS_ENABLED:"true",KALETHON_CUSTOMER_GATEWAY_VERIFIED:"true",KALETHON_MEMBERSHIP_ENABLED:"true"};
const o={id:"id1",orderNumber:"KAL-00000001",sessionId:"cs_test_abc123",currency:"gbp",total:12550,email:a,createdAt:"2026-12-13T08:10:00.000Z",updatedAt:"2026-12-13T08:50:00.000Z",status:"completed",paymentStatus:"paid",fulfilmentStatus:"delivered"};
const e={orderNumber:o.orderNumber,currency:"gbp",paidMinorUnits:o.total,confirmedRefundMinorUnits:0,pendingMinorUnits:0,observedAt:now};
test("membership and trial credit settings fail closed; no live or pending-refund orders",()=>{
 assert.equal(membershipEnabled({}),false);assert.equal(membershipEnabled(flags),true);assert.equal(pointsRate({}),null);assert.equal(pointsRate({KALETHON_TRIAL_POINTS_PER_GBP:"101"}),null);assert.equal(trialCredit(o,e,2,now),250);
 for(const bad of [{...o,sessionId:"cs_live_abc123"},{...o,status:"new"},{...o,fulfilmentStatus:"shipped"},{...o,paymentStatus:"refunded"}])assert.throws(()=>trialCredit(bad,e,2,now));
 assert.throws(()=>trialCredit(o,{...e,pendingMinorUnits:100},2,now));
 assert.throws(()=>validatePointEvidence(o,{...e,observedAt:join},now));
 assert.throws(()=>parseMemberCommand({active:true,revision:0,version:membershipVersion,email:b}));
});
function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec("CREATE TABLE commerce_orders(id TEXT PRIMARY KEY,order_number TEXT UNIQUE,stripe_session_id TEXT,currency TEXT,total INT,customer_email TEXT,created_at TEXT,updated_at TEXT,status TEXT,payment_status TEXT,fulfilment_status TEXT);CREATE TABLE commerce_questions(id TEXT PRIMARY KEY,order_number TEXT,status TEXT);");
 const migration=readFileSync(new URL("../db/migrations/20261213_membership_trial.sql",import.meta.url),"utf8");sql.exec(migration);sql.exec(migration);
 sql.prepare("INSERT INTO commerce_orders VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(o.id,o.orderNumber,o.sessionId,o.currency,o.total,a,o.createdAt,o.updatedAt,o.status,o.paymentStatus,o.fulfilmentStatus);
 const db={prepare(q){const s=sql.prepare(q);const b=(args=[])=>({bind(...v){return b(v)},first:()=>s.get(...args)??null,all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})});return b();}};
 return {sql,db};
}
test("atomic credits and voids, no duplicate, ownership and withdrawal",async()=>{
 const {sql,db}=fixture();try{
 assert.equal((await readMembership(db,a)).membership.active,false);
 assert.equal(await creditTrialPoints(db,o,e,2,250,"test review",actor,now),false);
 assert.equal(await changeMembership(db,a,command(true,0),join),true);
 assert.equal(await changeMembership(db,a,command(true,0),join),false);
 assert.equal((await loadPointOrder(db,o.orderNumber)).email,a);
 assert.equal(await creditTrialPoints(db,o,e,2,250,"test review",actor,now),true);
 assert.equal(await creditTrialPoints(db,o,e,2,250,"test review",actor,now),false);
 assert.equal((await readMembership(db,a)).balance,250);assert.equal((await readMembership(db,b)).balance,0);
 assert.doesNotMatch(JSON.stringify(await readMembership(db,a)),/example.test|test review|cs_test/);
 assert.equal(await changeMembership(db,a,command(false,0),now),true);
 assert.equal(await changeMembership(db,a,command(false,0),now),true);
 assert.equal((await readMembership(db,a)).membership.active,false);
 assert.equal(await reverseTrialPoints(db,o,e,"test review",actor,now),false);
 assert.equal(await reverseTrialPoints(db,o,{...e,confirmedRefundMinorUnits:100},"confirmed refund",actor,now),true);
 assert.equal(await reverseTrialPoints(db,o,{...e,confirmedRefundMinorUnits:100},"confirmed refund",actor,now),false);
 assert.equal((await readMembership(db,a)).balance,0);assert.equal((await readMembership(db,a)).entries.length,2);
 assert.deepEqual(sql.prepare("SELECT active FROM commerce_membership_events ORDER BY revision").all().map(r=>r.active),[1,0]);
 }finally{sql.close();}
});
test("stale orders, old orders, and returns block credit",async()=>{
 const {sql,db}=fixture();try{
 await changeMembership(db,a,command(true,0),now);
 assert.equal(await creditTrialPoints(db,o,e,2,250,"test review",actor,now),false);
 await changeMembership(db,a,command(false,1),now);
 await changeMembership(db,a,command(true,2),join);
 sql.prepare("INSERT INTO commerce_questions VALUES(?,?,?)").run("account-return:"+o.id,o.orderNumber,"closed");
 assert.equal(await creditTrialPoints(db,o,e,2,250,"test review",actor,now),false);
 sql.exec("DELETE FROM commerce_questions; UPDATE commerce_orders SET updated_at='changed'");
 assert.equal(await creditTrialPoints(db,o,e,2,250,"test review",actor,now),false);
 }finally{sql.close();}
});
test("bundled routes reject disabled, anonymous, non-owner and foreign origins",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(path,options={})=>worker.fetch(new Request("http://localhost"+path,options),{},{waitUntil(){},passThroughOnException(){}});
 const keys=[...Object.keys(flags),"ADMIN_EMAILS","FULFILMENT_EMAILS","KALETHON_TRIAL_POINTS_ENABLED","ADMIN_IDENTITY_PROVIDER"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{delete process.env.KALETHON_MEMBERSHIP_ENABLED;process.env.ADMIN_IDENTITY_PROVIDER="sites";assert.equal((await call("/api/account/membership")).status,503);Object.assign(process.env,flags);assert.equal((await call("/api/account/membership")).status,401);
 const h={"oai-authenticated-user-email":a,Origin:"https://foreign.test","Content-Type":"application/json"};
 assert.equal((await call("/api/account/membership",{method:"POST",headers:h,body:"{}"})).status,403);
 process.env.ADMIN_EMAILS=actor;process.env.FULFILMENT_EMAILS="packing@example.test";delete process.env.KALETHON_TRIAL_POINTS_ENABLED;
 const post=(email)=>call("/api/admin/trial-points",{method:"POST",headers:{"oai-authenticated-user-email":email,Origin:"http://localhost","Content-Type":"application/json"},body:"{}"});
 assert.equal((await post("packing@example.test")).status,403);assert.equal((await post(actor)).status,503);
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
