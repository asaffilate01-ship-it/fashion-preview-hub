import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {parseSafetyCase,safetyRecordingEnabled} from "../lib/safety-hold.ts";
import {openSafetyCase,getSafetyCase,safetyCaseOrders} from "../db/safety-hold.ts";
import {ensureCommerceSchema} from "../db/bootstrap.ts";
const now="2026-12-14T12:52:00Z",owner="owner@example.test",sku="KAL-POLO-BONE";
const input=parseSafetyCase({sku,lotReference:"Unknown lot",reason:"Verified incident requires whole SKU withdrawal",reference:"INC-001",confirmed:true});
test("whole SKU safety case atomically withdraws and holds historical and late orders",async()=>{
 const sql=new DatabaseSync(":memory:");
 const db={prepare(q){const s=sql.prepare(q);const b=(a=[])=>({bind(...v){return b(v)},first:()=>s.get(...a)??null,all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})});return b();}};
 try{
 await ensureCommerceSchema(db);
 for(const file of ["20261212_receipt_stock_release.sql","20261214_safety_hold.sql","20261214_safety_hold.sql"])sql.exec(readFileSync(new URL("../db/migrations/"+file,import.meta.url),"utf8"));
 const product=sql.prepare("INSERT INTO commerce_products(id,sku,slug,name,category,product_type,image,price,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)");
 product.run("p",sku,"polo","Polo","Polos","Garment","/image",1000,now,now);product.run("other","KAL-OTHER","other","Other","Polos","Garment","/image",1000,now,now);
 const order=sql.prepare("INSERT INTO commerce_orders(id,order_number,stripe_session_id,created_at,updated_at) VALUES(?,?,?,?,?)");
 const line=sql.prepare("INSERT INTO commerce_order_items(id,order_id,product_id,sku,name,quantity,unit_amount,total_amount) VALUES(?,?,?,?,?,1,1000,1000)");
 order.run("o1","KAL-00000001","cs_test_1",now,now);line.run("i1","o1","p",sku+"--M","Polo");line.run("i2","o1","p",sku+"--S","Polo");
 order.run("o2","KAL-00000002","cs_test_2",now,now);line.run("i3","o2","other","KAL-OTHER","Other");
 assert.equal(safetyRecordingEnabled({}),false);
 const c=await openSafetyCase(db,input,owner,now);assert.equal(c.affectedOrders,1);
 assert.equal(sql.prepare("SELECT active FROM commerce_products WHERE id='p'").get().active,0);
 assert.equal(sql.prepare("SELECT active FROM commerce_products WHERE id='other'").get().active,1);
 await assert.rejects(openSafetyCase(db,input,owner,now),/already withdrawn/);
 assert.throws(()=>sql.exec("UPDATE commerce_products SET active=1 WHERE id='p'"),/Safety withdrawal/);
 assert.throws(()=>sql.exec("UPDATE commerce_orders SET fulfilment_status='shipped' WHERE id='o1'"),/Safety withdrawal/);
 assert.throws(()=>sql.exec("UPDATE commerce_orders SET status='completed' WHERE id='o1'"),/Safety withdrawal/);
 assert.throws(()=>sql.exec("DELETE FROM commerce_order_changes WHERE field='safety'"),/immutable/);
 sql.exec("UPDATE commerce_orders SET fulfilment_status='shipped' WHERE id='o2'");
 order.run("o3","KAL-00000003","cs_test_3",now,now);line.run("i4","o3",null,sku+"--L","Polo");
 assert.equal((await getSafetyCase(db,c.id)).affectedOrders,2);
 assert.equal((await safetyCaseOrders(db,c.id,null)).length,2);
 assert.equal((await safetyCaseOrders(db,c.id,"KAL-00000001"))[0].orderNumber,"KAL-00000003");
 assert.equal(sql.prepare("SELECT payment_status FROM commerce_orders WHERE id='o3'").get().payment_status,"paid");
 assert.throws(()=>sql.prepare("INSERT INTO commerce_receipt_stock_releases(id,receipt_id,purchase_id,supplier_id,lot_key,sku,inspection_id,inspection_version,quantity,counts_json,evidence_json,note,actor,posted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run("r","w","a","s","lot",sku,"i",1,1,"{}","{}","n",owner,now),/Safety withdrawal/);
 assert.throws(()=>sql.exec("DELETE FROM commerce_safety_cases"),/immutable/);
 }finally{sql.close();}
});
test("existing order and packing queries prioritise safety and cannot clear it",()=>{
 const commerce=readFileSync(new URL("../db/commerce.ts",import.meta.url),"utf8");
 assert.match(commerce,/field='safety'.*field='inventory'/);assert.match(commerce,/revision\.startsWith\("safety:"\)/);
 const packing=readFileSync(new URL("../app/api/admin/commerce/packing/slip/route.ts",import.meta.url),"utf8");assert.match(packing,/Product safety withdrawal/);
});
test("safety endpoint is owner-only, same-origin and explicitly enabled",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={})=>worker.fetch(new Request("http://localhost/api/admin/safety",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json",...headers},body:"{}"}),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["ADMIN_EMAILS","FULFILMENT_EMAILS","KALETHON_SAFETY_HOLD_ENABLED"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{process.env.ADMIN_EMAILS=owner;process.env.FULFILMENT_EMAILS="packing@example.test";delete process.env.KALETHON_SAFETY_HOLD_ENABLED;assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":"packing@example.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":owner,Origin:"https://foreign.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":owner})).status,503);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
