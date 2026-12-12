import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {featuredProducts} from "../lib/featured-products.ts";
import {parseReceiptRelease,validateReceiptRelease,receiptReleaseEnabled} from "../lib/receipt-stock-release.ts";
import {postReceiptStock} from "../db/receipt-stock-release.ts";
const d=featuredProducts.find(p=>p.sku==="KAL-POLO-BONE"),now="2026-12-12T17:00:00Z",actor="owner@example.test";
const ids=["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","cccccccc-cccc-cccc-cccc-cccccccccccc","dddddddd-dddd-dddd-dddd-dddddddddddd","eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee","ffffffff-ffff-ffff-ffff-ffffffffffff"];
function evidence(){
 const [receiptId,purchaseId,inspectionId,costingId,supplierId,sampleId]=ids;
 const counts=Object.fromEntries(d.sizes.map((s,n)=>[s,n===0?2:n===1?3:0]));
 const current={costingId,costingVersion:2,supplierId,supplierVersion:3,sampleId,sampleVersion:4,model:d.sku,colourway:d.colour,quantity:5,totalPence:5000,validUntil:"2027-01-01"};
 const purchase={id:purchaseId,pins:current,input:{costingId,costingVersion:2,breakdown:Object.entries(counts).filter(([,q])=>q).map(([label,quantity])=>({label,quantity}))},decision:"approved",requestedBy:"procurement@example.test",reviewedBy:"reviewer@example.test"};
 const receipt={id:receiptId,supplierId,costingVersion:2,sampleId,sampleVersion:4,model:d.sku,planned:5,details:{costingId,lot:"LOT-1",quantity:5},receivedBy:"receiver@example.test",reviewedBy:"counter@example.test",counted:5,damaged:0,totalReported:5};
 const inspection={id:inspectionId,kind:"inspection",status:"reviewed",version:1,details:{costingId,_costingVersion:"2",_supplierId:supplierId,lot:"LOT-1",decision:"pass",received:"5",examined:"5",critical:"0",report:"SIGNED-01"}};
 const sample={id:sampleId,version:4,details:{family:"KL-L05"}};
 const input=parseReceiptRelease({receiptId,purchaseId,inspectionId,counts,note:"Verified physical count and lot traceability against warehouse record",confirmed:true});
 return {input,e:{receipt,purchase,current,inspection,sample,design:d,family:"KL-L05",failedLot:false}};
}
test("release fails closed and requires exact complete evidence, counts and independence",()=>{
 const {input,e}=evidence();
 assert.equal(receiptReleaseEnabled({}),false);assert.equal(receiptReleaseEnabled({KALETHON_RECEIPT_STOCK_RELEASE_ENABLED:"true",CHECKOUT_ENABLED:"false"}),true);
 assert.equal(validateReceiptRelease(input,e,actor),true);
 assert.throws(()=>validateReceiptRelease(input,{...e,failedLot:true},actor));
 assert.throws(()=>validateReceiptRelease(input,{...e,receipt:{...e.receipt,damaged:1}},actor));
 assert.throws(()=>validateReceiptRelease(input,e,e.receipt.receivedBy));
 assert.throws(()=>validateReceiptRelease({...input,counts:{...input.counts,[d.sizes[0]]:3}},e,actor));
 assert.throws(()=>validateReceiptRelease(input,{...e,current:{...e.current,costingVersion:3}},actor));
});
function fixture(){
 const {input,e}=evidence(),sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE commerce_products(id TEXT PRIMARY KEY,sku TEXT,slug TEXT,track_inventory INT,updated_at TEXT,active INT);CREATE TABLE commerce_inventory(id TEXT PRIMARY KEY,sku TEXT,product_id TEXT,option_name TEXT,size TEXT,colour TEXT,stock_on_hand INT,stock_reserved INT,updated_at TEXT);CREATE TABLE commerce_inventory_movements(id TEXT PRIMARY KEY,inventory_id TEXT,movement_type TEXT,quantity INT,reference TEXT,note TEXT,created_at TEXT);CREATE TABLE commerce_checkout_requests(sku TEXT);CREATE TABLE commerce_checkout_allocations(inventory_id TEXT);CREATE TABLE commerce_factory_record_revisions(record_id TEXT,version INT,kind TEXT,status TEXT,details_json TEXT);CREATE TABLE commerce_manufacturing_sample_revisions(sample_id TEXT,version INT,status TEXT);CREATE TABLE commerce_warehouse_receipts(id TEXT,costing_id TEXT,costing_version INT,supplier_id TEXT,sample_id TEXT,sample_version INT,model TEXT,lot TEXT,quantity INT,planned INT,received_by TEXT);CREATE TABLE commerce_warehouse_count_reviews(receipt_id TEXT,counted INT,damaged INT,reviewed_by TEXT);");
 for(const file of ["20261212_purchase_authorisations.sql","20261212_receipt_stock_release.sql"])sql.exec(readFileSync(new URL("../db/migrations/"+file,import.meta.url),"utf8"));
 const c=e.current,p=e.purchase,r=e.receipt,i=e.inspection;
 sql.prepare("INSERT INTO commerce_products VALUES(?,?,?,?,?,?)").run("product",d.sku,d.slug,1,"v1",0);
 const inv=sql.prepare("INSERT INTO commerce_inventory VALUES(?,?,?,?,?,?,?,?,?)");
 inv.run("pool",d.sku,"product","Core run","All sizes","Standard",0,0,"v1");
 for(const [j,size] of d.sizes.entries())inv.run("variant"+j,d.sku+"--"+size.replace(/ /g,"-"),"product","Verified size",size,d.colour,0,0,"v1");
 sql.prepare("INSERT INTO commerce_purchase_authorisations VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(p.id,c.costingId,c.costingVersion,c.supplierId,c.supplierVersion,c.sampleId,c.sampleVersion,JSON.stringify(p.input),JSON.stringify(p.pins),p.requestedBy,now);
 sql.prepare("INSERT INTO commerce_purchase_reviews VALUES(?,?,?,?,?)").run(p.id,"approved","review",p.reviewedBy,now);
 sql.prepare("INSERT INTO commerce_warehouse_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(r.id,c.costingId,c.costingVersion,c.supplierId,c.sampleId,c.sampleVersion,d.sku,r.details.lot,5,5,r.receivedBy);
 sql.prepare("INSERT INTO commerce_warehouse_count_reviews VALUES(?,?,?,?)").run(r.id,5,0,r.reviewedBy);
 const factory=sql.prepare("INSERT INTO commerce_factory_record_revisions VALUES(?,?,?,?,?)");
 factory.run(c.costingId,c.costingVersion,"costing","reviewed",JSON.stringify({validUntil:c.validUntil,supplierId:c.supplierId}));
 factory.run(c.supplierId,c.supplierVersion,"supplier","reviewed",JSON.stringify({validUntil:c.validUntil}));
 factory.run(i.id,i.version,"inspection","reviewed",JSON.stringify(i.details));
 sql.prepare("INSERT INTO commerce_manufacturing_sample_revisions VALUES(?,?,?)").run(c.sampleId,c.sampleVersion,"sample-approved");
 const db={prepare(query){const s=sql.prepare(query);const bound=(a=[])=>({bind(...v){return bound(v)},first:()=>s.get(...a)??null,all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})});return bound();},batch(statements){sql.exec("BEGIN");try{const result=statements.map(s=>s.run());sql.exec("COMMIT");return result;}catch(e){sql.exec("ROLLBACK");throw e;}}};
 return {sql,db,input,e,factory};
}
test("controlled posting uses one atomic ledger credit, leaves publication unchanged, rejects duplicate and rolls back on movement failure",async()=>{
 const {sql,db,input,e}=fixture();
 try{
 sql.exec("CREATE TRIGGER fail_movement BEFORE INSERT ON commerce_inventory_movements BEGIN SELECT RAISE(ABORT,'test rollback'); END;");
 await assert.rejects(postReceiptStock(db,input,e,actor,now),/test rollback/);
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_receipt_stock_releases").get().n,0);
 sql.exec("DROP TRIGGER fail_movement");
 assert.equal((await postReceiptStock(db,input,e,actor,now)).quantity,5);
 assert.equal(sql.prepare("SELECT SUM(stock_on_hand) n FROM commerce_inventory").get().n,5);
 assert.equal(sql.prepare("SELECT SUM(quantity) n FROM commerce_inventory_movements").get().n,5);
 assert.equal(sql.prepare("SELECT active FROM commerce_products").get().active,0);
 await assert.rejects(postReceiptStock(db,input,e,actor,now),/Release blocked/);
 assert.equal(sql.prepare("SELECT SUM(stock_on_hand) n FROM commerce_inventory").get().n,5);
 }finally{sql.close();}
});
test("atomic guard rejects newer evidence, failed lots and pending checkout without any movement",async()=>{
 const {sql,db,input,e,factory}=fixture();
 try{
 sql.prepare("INSERT INTO commerce_checkout_requests VALUES(?)").run(d.sku);
 await assert.rejects(postReceiptStock(db,input,e,actor,now),/Release blocked/);sql.exec("DELETE FROM commerce_checkout_requests");
 factory.run("failed",1,"inspection","quarantined",JSON.stringify({costingId:e.current.costingId,decision:"fail",lot:" lot-1 "}));
 await assert.rejects(postReceiptStock(db,input,e,actor,now),/Release blocked/);sql.exec("DELETE FROM commerce_factory_record_revisions WHERE record_id='failed'");
 sql.prepare("INSERT INTO commerce_manufacturing_sample_revisions VALUES(?,?,?)").run(e.current.sampleId,e.current.sampleVersion+1,"changes-requested");
 await assert.rejects(postReceiptStock(db,input,e,actor,now),/Release blocked/);
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_inventory_movements").get().n,0);
 }finally{sql.close();}
});
test("public and non-owner calls cannot post inventory and feature defaults off",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={},method="GET")=>worker.fetch(new Request("http://localhost/api/admin/receipt-stock-release",{method,headers:{...headers,...(method==="POST"?{"Content-Type":"application/json"}:{})},...(method==="POST"?{body:"{}"}:{})}),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["ADMIN_EMAILS","MERCHANDISING_EMAILS","KALETHON_RECEIPT_STOCK_RELEASE_ENABLED","CHECKOUT_ENABLED"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{process.env.ADMIN_EMAILS=actor;process.env.MERCHANDISING_EMAILS="merch@example.test";delete process.env.KALETHON_RECEIPT_STOCK_RELEASE_ENABLED;assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":"merch@example.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":actor,Origin:"http://localhost"},"POST")).status,503);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
