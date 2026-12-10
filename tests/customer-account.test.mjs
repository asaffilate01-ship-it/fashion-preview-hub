import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {accountEnabled,customerEmail,returnInput,accountCursor} from "../lib/customer-account-policy.ts";
import {customerOrders,requestCustomerReturn} from "../db/customer-account.ts";
const env={KALETHON_CUSTOMER_ACCOUNTS_ENABLED:"true",KALETHON_CUSTOMER_GATEWAY_VERIFIED:"true"};
test("account policy fails closed, only accepts canonical identity and valid returns",()=>{
 assert.equal(accountEnabled({}),false);assert.equal(accountEnabled({...env,KALETHON_CUSTOMER_GATEWAY_VERIFIED:"false"}),false);assert.equal(accountEnabled({...env,ADMIN_IDENTITY_PROVIDER:"cloudflare-access"}),false);assert.equal(accountEnabled(env),true);
 assert.equal(customerEmail(" Buyer@Example.test "),"buyer@example.test");assert.equal(customerEmail("a@example.test,b@example.test"),null);
 assert.throws(()=>returnInput({orderNumber:"KAL-1",reason:"refund now",notes:"Valid description"}));assert.throws(()=>accountCursor(new URLSearchParams({before:"today"})));
 assert.deepEqual(returnInput({orderNumber:"KAL-00000001",reason:"Fit or size",notes:"Wrong size for me",email:"not-trusted@example.test"}),{orderNumber:"KAL-00000001",reason:"Fit or size",notes:"Wrong size for me"});
});
test("customer order SQL scopes email and idempotent return insertion; no private fields returned",async()=>{
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE commerce_orders(id TEXT PRIMARY KEY,order_number TEXT UNIQUE,customer_email TEXT,customer_name TEXT,created_at TEXT,status TEXT,payment_status TEXT,fulfilment_status TEXT,currency TEXT,total INT,stripe_session_id TEXT,shipping_address TEXT);CREATE TABLE commerce_questions(id TEXT PRIMARY KEY,customer_name TEXT,customer_email TEXT,order_number TEXT,subject TEXT,message TEXT,status TEXT,priority TEXT,created_at TEXT,updated_at TEXT);");
 const db={prepare(query){const s=sql.prepare(query);const b=(a=[])=>({bind(...v){return b(v)},run:async()=>({meta:{changes:s.run(...a).changes}}),first:async()=>s.get(...a)??null,all:async()=>({results:s.all(...a)})});return b();}};
 try{
  const insert=sql.prepare("INSERT INTO commerce_orders VALUES(?,?,?,?,?,?,?,?,?,?,?,?)");
  for(let i=1;i<=28;i++)insert.run("id"+i,"KAL-"+String(i).padStart(8,"0"),i===28?"other@example.test":"BUYER@example.test","Buyer","2026-12-10T10:00:00.000Z","new","paid","unfulfilled","gbp",1000,"secret","address");
  const page=await customerOrders(db,"buyer@example.test",null);assert.equal(page.orders.length,25);assert.ok(page.next);assert.doesNotMatch(JSON.stringify(page),/secret|address|other@example|BUYER|id28/);
  const last=await customerOrders(db,"buyer@example.test",page.next);assert.equal(last.orders.length,2);assert.equal(new Set([...page.orders,...last.orders].map(r=>r.orderNumber)).size,27);
  const input={orderNumber:"KAL-00000001",reason:"Fit or size",notes:"Wrong size for me"};
  assert.equal(await requestCustomerReturn(db,"other@example.test",input,"now"),null);
  assert.deepEqual(await requestCustomerReturn(db,"buyer@example.test",input,"now"),{status:"open"});
  await requestCustomerReturn(db,"buyer@example.test",{...input,notes:"Do not overwrite"},"later");
  const rows=sql.prepare("SELECT * FROM commerce_questions").all();assert.equal(rows.length,1);assert.equal(rows[0].message,input.notes);assert.equal(rows[0].subject,"[ACCOUNT RETURN] Fit or size");
  assert.equal((await customerOrders(db,"other@example.test",null)).orders[0].returnStatus,null);
 }finally{sql.close();}
});
test("account routes default off, reject anonymous and cross-origin requests, and reserve return subjects",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const run=(path,options={})=>worker.fetch(new Request("http://localhost"+path,options),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
 const keys=[...Object.keys(env),"ADMIN_IDENTITY_PROVIDER"];const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
  delete process.env.KALETHON_CUSTOMER_ACCOUNTS_ENABLED;delete process.env.KALETHON_CUSTOMER_GATEWAY_VERIFIED;process.env.ADMIN_IDENTITY_PROVIDER="sites";
  const disabled=await run("/api/account/orders",{headers:{"oai-authenticated-user-email":"buyer@example.test"}});assert.equal(disabled.status,503);assert.match(disabled.headers.get("cache-control"),/no-store/);
  const page=await run("/account",{headers:{accept:"text/html"}});assert.equal(page.status,200);assert.match(await page.text(),/Online order history is not currently available/);
  Object.assign(process.env,env);
  assert.equal((await run("/api/account/orders")).status,401);
  assert.equal((await run("/api/account/orders",{method:"POST",headers:{"oai-authenticated-user-email":"buyer@example.test",Origin:"https://untrusted.test","Content-Type":"application/json"},body:"{}"})).status,403);
  assert.equal((await run("/api/questions",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"subject":"[ACCOUNT RETURN] spoof"}'})).status,400);
 }finally{for(const [k,v] of Object.entries(saved)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
