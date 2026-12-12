import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {correctiveInput,correctiveReview,correctiveStatus} from "../lib/corrective-actions.ts";
import {ensureCorrectiveSchema,submitCorrective,reviewCorrective,listCorrectiveCases,listFailures} from "../db/corrective-actions.ts";
const failureId="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",now="2026-12-12T12:00:00Z",maker="maker@example.test",reviewer="reviewer@example.test";
const input={failureId,failureVersion:1,containment:"Held bin 1",cause:"Failed seam test",correction:"Reinforced seam and recorded sample",reinspection:"REPORT-2",result:"pass"};
test("corrective evidence requires a specific failure version and documented outcome",()=>{
 assert.deepEqual(correctiveInput(input),input);
 assert.throws(()=>correctiveInput({...input,failureVersion:0}));
 assert.throws(()=>correctiveInput({...input,reinspection:""}));
 assert.throws(()=>correctiveReview({decision:"accepted-evidence",note:"short"}));
});
test("corrective evidence is unique, independently reviewed and cannot erase failed report",async()=>{
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE commerce_factory_record_revisions(record_id TEXT,version INTEGER,kind TEXT,details_json TEXT,created_at TEXT,PRIMARY KEY(record_id,version))");
 const db={prepare(q){const s=sql.prepare(q);const b=(args=[])=>({bind(...v){return b(v)},run:async()=>({meta:{changes:s.run(...args).changes}}),first:async()=>s.get(...args)??null,all:async()=>({results:s.all(...args)})});return b();}};
 try{
  const ins=sql.prepare("INSERT INTO commerce_factory_record_revisions VALUES (?,?,?,?,?)");
  ins.run("cost",1,"costing",JSON.stringify({supplierId:"supplier"}),now);
  ins.run(failureId,1,"inspection",JSON.stringify({costingId:"cost",decision:"fail",lot:"LOT-A",report:"REPORT-1"}),now);
  await ensureCorrectiveSchema(db);
  assert.equal((await listFailures(db)).length,1);
  await assert.rejects(submitCorrective(db,{...input,reinspection:" report-1 "},maker,now),/distinct/);
  const record=await submitCorrective(db,correctiveInput(input),maker,now);
  await assert.rejects(submitCorrective(db,{...input,reinspection:"report-2"},maker,now),/already recorded/);
  const decision=correctiveReview({decision:"accepted-evidence",note:"Independent report and physical evidence reviewed."});
  await assert.rejects(reviewCorrective(db,record.id,decision,maker,now),/Independent/);
  const reviewed=await reviewCorrective(db,record.id,decision,reviewer,now);assert.match(correctiveStatus(reviewed),/lot remains held/);
  await assert.rejects(reviewCorrective(db,record.id,decision,reviewer,now),/already recorded/);
  const failed=await submitCorrective(db,{...input,reinspection:"REPORT-3",result:"fail"},maker,now);
  await assert.rejects(reviewCorrective(db,failed.id,decision,reviewer,now),/failed reinspection/);
  await reviewCorrective(db,failed.id,{decision:"further-action",note:"Reinspection still fails"},reviewer,now);
  ins.run(failureId,2,"inspection",JSON.stringify({costingId:"cost",decision:"fail",lot:"LOT-A",report:"REPORT-1"}),now);
  await assert.rejects(submitCorrective(db,{...input,reinspection:"REPORT-4"},maker,now),/revision changed/);
  assert.equal((await listCorrectiveCases(db,failureId)).length,2);
  assert.equal((await listFailures(db))[0].version,2);
  assert.equal(sql.prepare("SELECT count(*) n FROM commerce_factory_record_revisions WHERE kind='inspection' AND json_extract(details_json,'$.decision')='fail'").get().n,2);
 }finally{sql.close();}
});
test("corrective API is staff-only and rejects cross-origin writes",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={},method="GET")=>worker.fetch(new Request("http://localhost/api/admin/corrective-actions",{method,headers:{...headers,...(method==="POST"?{"Content-Type":"application/json"}:{})},...(method==="POST"?{body:"{}"}:{})}),{},{waitUntil(){},passThroughOnException(){}});
 const old=process.env.PRODUCTION_EMAILS;try{process.env.PRODUCTION_EMAILS=maker;assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":maker,Origin:"https://untrusted.test"},"POST")).status,403);}finally{if(old===undefined)delete process.env.PRODUCTION_EMAILS;else process.env.PRODUCTION_EMAILS=old;}
});
