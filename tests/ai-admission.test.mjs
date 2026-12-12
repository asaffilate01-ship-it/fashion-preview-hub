import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {dailyAiLimit} from "../lib/ai-admission-policy.ts";
import {reserveDailyAiRequest} from "../db/ai-admission.ts";
test("paid requests require explicit feature flags and bounded daily ceilings",()=>{
 assert.equal(dailyAiLimit({KALETHON_TRY_ON_DAILY_LIMIT:"10"},"try-on"),null);
 const enabled={KALETHON_TRY_ON_ENABLED:"true",KALETHON_CONCIERGE_PILOT:"true",KALETHON_TRY_ON_DAILY_LIMIT:"10",KALETHON_CONCIERGE_DAILY_LIMIT:"3"};
 assert.equal(dailyAiLimit(enabled,"try-on"),10);assert.equal(dailyAiLimit(enabled,"concierge"),3);
 for(const v of ["0","-1","1.5","10001"," 10","01","abc"])assert.equal(dailyAiLimit({...enabled,KALETHON_TRY_ON_DAILY_LIMIT:v},"try-on"),null);
});
test("actual migration: atomic daily quota, no reset on error, separate services and UTC dates",async()=>{
 const sql=new DatabaseSync(":memory:");const migration=readFileSync(new URL("../db/migrations/20261212_ai_admission.sql",import.meta.url),"utf8");sql.exec(migration);sql.exec(migration);
 const db={prepare(query){const s=sql.prepare(query);return {bind(...a){return {run:async()=>({meta:{changes:s.run(...a).changes}})}}};}};
 try{
 const now=new Date("2026-12-12T23:59:59Z");
 const results=await Promise.all(Array.from({length:12},()=>reserveDailyAiRequest(db,"try-on",3,now)));
 assert.equal(results.filter(Boolean).length,3);
 assert.equal(await reserveDailyAiRequest(db,"try-on",2,now),false);
 assert.equal(await reserveDailyAiRequest(db,"try-on",4,now),true);
 assert.equal(await reserveDailyAiRequest(db,"concierge",1,now),true);
 assert.equal(await reserveDailyAiRequest(db,"concierge",1,now),false);
 assert.equal(await reserveDailyAiRequest(db,"try-on",1,new Date("2026-12-13T00:00:00Z")),true);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM commerce_ai_daily_admissions").get().n,3);
 await assert.rejects(reserveDailyAiRequest(db,"try-on",0,now));
 }finally{sql.close();}
});
