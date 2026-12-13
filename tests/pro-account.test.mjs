import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {proAccountEnabled,proAccountCursor,assertProAccountRequest,safeProAccountStatus} from "../lib/pro-account-policy.ts";
const source=readFileSync(new URL("../db/pro-account.ts",import.meta.url),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};new Function("require","exports",js)(key=>key==="@/lib/pro-account-policy"?{safeProAccountStatus}:null,exports);
const {submitTrackedQuote,listTrackedQuotes}=exports;
const now="2026-12-13T00:00:00.000Z",email="buyer@example.test",id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const quote={department:"team-pro",category:"Team kits",product:"Cricket match whites",quantity:25,customerEmail:email};
const inbox={customerName:"Test Club",customerEmail:email,subject:"[PRO QUOTE] Team & Pro / Team kits",message:"Private roster details and contact information"};
test("explicit verified identity and strict cursor",()=>{
 assert.equal(proAccountEnabled({}),false);
 assert.equal(proAccountEnabled({KALETHON_CUSTOMER_ACCOUNTS_ENABLED:"true",KALETHON_CUSTOMER_GATEWAY_VERIFIED:"true",KALETHON_PRO_ACCOUNT_ENABLED:"true"}),true);
 assert.throws(()=>assertProAccountRequest("other@example.test",id,quote));
 assert.throws(()=>assertProAccountRequest(null,id,quote));
 assert.deepEqual(assertProAccountRequest(email,id,quote),{email,requestId:id});
 assert.throws(()=>proAccountCursor(new URLSearchParams({email})));
 assert.throws(()=>proAccountCursor(new URLSearchParams({before:now})));
 assert.deepEqual(proAccountCursor(new URLSearchParams({before:now,id})),{before:now,id});
});
function fixture(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE commerce_questions(id TEXT PRIMARY KEY,customer_name TEXT,customer_email TEXT,order_number TEXT,subject TEXT,message TEXT,status TEXT,priority TEXT,created_at TEXT,updated_at TEXT);CREATE TABLE commerce_trade_prices(id TEXT PRIMARY KEY,quote_question_id TEXT,revision INT,status TEXT,valid_until TEXT);CREATE TABLE commerce_trade_price_reviews(price_id TEXT,status TEXT,token_expires_at TEXT);CREATE TABLE commerce_pro_proofs(quote_question_id TEXT,version INT,status TEXT);");
 sql.exec(readFileSync(new URL("../db/migrations/20261213_pro_account.sql",import.meta.url),"utf8"));
 const db={prepare(q){const s=sql.prepare(q);const b=(args=[])=>({bind(...a){return b(a)},first:()=>s.get(...args)??null,all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})});return b();},batch(statements){sql.exec("BEGIN");try{const r=statements.map(s=>s.run());sql.exec("COMMIT");return r;}catch(e){sql.exec("ROLLBACK");throw e;}}};
 return {sql,db};
}
test("atomic submission, scoped retry, guest exclusion, and current status-only projection",async()=>{
 const {sql,db}=fixture();try{
 sql.prepare("INSERT INTO commerce_questions VALUES(?,?,?,?,?,?,?,?,?,?)").run("guest","Guest",email,null,inbox.subject,"Guest roster","open","normal","2026-12-10T12:00:00.000Z",now);
 const first=await submitTrackedQuote(db,email,id,quote,inbox,now);assert.equal(first.kind,"created");
 const retry=await submitTrackedQuote(db,email,id,quote,inbox,now);assert.equal(retry.kind,"duplicate");assert.equal(retry.reference,first.reference);
 assert.equal((await submitTrackedQuote(db,email,id,{...quote,quantity:26},inbox,now)).kind,"conflict");
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_questions").get().n,2);
 assert.equal((await listTrackedQuotes(db,"other@example.test",null,now)).requests.length,0);
 const q=sql.prepare("SELECT question_id FROM commerce_pro_account_links").get().question_id;
 sql.prepare("INSERT INTO commerce_trade_prices VALUES(?,?,?,?,?)").run("old",q,1,"review_ready","2027-01-01");
 sql.prepare("INSERT INTO commerce_trade_price_reviews VALUES(?,?,?)").run("old","accepted",null);
 sql.prepare("INSERT INTO commerce_trade_prices VALUES(?,?,?,?,?)").run("new",q,2,"review_ready","2027-01-01");
 sql.prepare("INSERT INTO commerce_pro_proofs VALUES(?,?,?)").run(q,1,"customer_approved");
 sql.prepare("INSERT INTO commerce_pro_proofs VALUES(?,?,?)").run(q,2,"draft");
 let page=await listTrackedQuotes(db,email,null,now);assert.equal(page.requests.length,1);assert.equal(page.requests[0].quotation,"not-issued");assert.equal(page.requests[0].artwork,"not-issued");assert.doesNotMatch(JSON.stringify(page),/buyer@example|Private roster|Guest roster|question_id/);
 sql.prepare("INSERT INTO commerce_trade_price_reviews VALUES(?,?,?)").run("new","issued","2027-01-01T12:00:00.000Z");
 page=await listTrackedQuotes(db,email,null,now);assert.equal(page.requests[0].quotation,"awaiting-review");
 sql.prepare("UPDATE commerce_trade_prices SET valid_until='2026-12-01' WHERE id='new'").run();
 assert.equal((await listTrackedQuotes(db,email,null,now)).requests[0].quotation,"expired");
 sql.prepare("UPDATE commerce_questions SET customer_email='other@example.test' WHERE id=?").run(q);
 assert.equal((await listTrackedQuotes(db,email,null,now)).requests.length,0);
 assert.equal((await listTrackedQuotes(db,"other@example.test",null,now)).requests.length,0);
 }finally{sql.close();}
});
test("link failure rolls back inbox and per-email rate limit shares existing enquiries",async()=>{
 const {sql,db}=fixture();try{
 sql.exec("CREATE TRIGGER fail_link BEFORE INSERT ON commerce_pro_account_links BEGIN SELECT RAISE(ABORT,'test rollback'); END;");
 await assert.rejects(submitTrackedQuote(db,email,id,quote,inbox,now),/test rollback/);
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_questions").get().n,0);
 sql.exec("DROP TRIGGER fail_link");
 for(let i=0;i<3;i++)sql.prepare("INSERT INTO commerce_questions VALUES(?,?,?,?,?,?,?,?,?,?)").run("existing"+i,"Guest",email,null,inbox.subject,"x","open","normal",now,now);
 assert.equal((await submitTrackedQuote(db,email,id,quote,inbox,now)).kind,"limited");
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_pro_account_links").get().n,0);
 }finally{sql.close();}
});
test("account status route defaults off and rejects unauthenticated access",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={})=>worker.fetch(new Request("http://localhost/api/account/pro-requests",{headers}),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["KALETHON_CUSTOMER_ACCOUNTS_ENABLED","KALETHON_CUSTOMER_GATEWAY_VERIFIED","KALETHON_PRO_ACCOUNT_ENABLED","ADMIN_IDENTITY_PROVIDER"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{delete process.env.KALETHON_PRO_ACCOUNT_ENABLED;assert.equal((await call()).status,503);Object.assign(process.env,{KALETHON_CUSTOMER_ACCOUNTS_ENABLED:"true",KALETHON_CUSTOMER_GATEWAY_VERIFIED:"true",KALETHON_PRO_ACCOUNT_ENABLED:"true",ADMIN_IDENTITY_PROVIDER:"sites"});assert.equal((await call()).status,401);const r=await call({"oai-authenticated-user-email":email});assert.equal(r.status,503);assert.match(r.headers.get("cache-control"),/no-store/);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
