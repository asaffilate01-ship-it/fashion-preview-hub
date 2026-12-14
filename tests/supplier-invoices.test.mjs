import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {parseInvoice,parseInvoiceReview,supplierInvoiceEnabled} from "../lib/supplier-invoice.ts";
import {submitSupplierInvoice,reviewSupplierInvoice,listInvoiceOrders,listSupplierInvoices} from "../db/supplier-invoices.ts";
const now="2026-12-14T15:17:00.000Z",owner="owner@example.test",maker="production@example.test",orderId="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const input=parseInvoice({orderId,invoiceReference:"INV-001",invoiceDate:"2026-12-14",statedPence:5000,basisReference:"Signed GBP basis",note:"Reviewed actual full supplier invoice",confirmed:true},now.slice(0,10));
function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec("CREATE TABLE commerce_warehouse_receipts(id TEXT PRIMARY KEY,costing_id TEXT,costing_version INT,supplier_id TEXT,sample_id TEXT,sample_version INT,quantity INT,planned INT,received_by TEXT);CREATE TABLE commerce_warehouse_count_reviews(receipt_id TEXT,counted INT,damaged INT,reviewed_by TEXT);CREATE TABLE commerce_safety_cases(sku TEXT)");
 for(const file of ["20261212_purchase_authorisations.sql","20261212_receipt_stock_release.sql","20261213_supplier_order_evidence.sql","20261214_supplier_invoice_evidence.sql"])sql.exec(readFileSync(new URL("../db/migrations/"+file,import.meta.url),"utf8"));
 const pins=JSON.stringify({supplierId:"s",totalPence:5000,quantity:5});
 sql.prepare("INSERT INTO commerce_purchase_authorisations VALUES(?,?,?,?,?,?,?,?,?,?,?)").run("p","c",2,"s",3,"sample",4,"{}",pins,maker,now);
 sql.prepare("INSERT INTO commerce_purchase_reviews VALUES(?,?,?,?,?)").run("p","approved","Independent review",owner,now);
 sql.prepare("INSERT INTO commerce_supplier_orders VALUES(?,?,?,?,?,?,?)").run(orderId,"p","PO-1","{}",pins,maker,now);
 sql.prepare("INSERT INTO commerce_supplier_order_events VALUES(?,?,?,?,?,?,?)").run(orderId,3,"acknowledged","Signed","Reviewed",owner,now);
 const db={prepare(q){const s=sql.prepare(q);const b=(a=[])=>({bind(...v){return b(v)},first:()=>s.get(...a)??null,all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})});return b();}};
 function receipt(){sql.prepare("INSERT INTO commerce_warehouse_receipts VALUES(?,?,?,?,?,?,?,?,?)").run("r","c",2,"s","sample",4,5,5,maker);sql.prepare("INSERT INTO commerce_warehouse_count_reviews VALUES(?,?,?,?)").run("r",5,0,owner);sql.prepare("INSERT INTO commerce_receipt_stock_releases VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run("release","r","p","s","lot","KAL-POLO-BONE","inspection",1,5,"{}","{}","Reviewed",owner,now);}
 return {sql,db,receipt};
}
test("strict input and no default activation",()=>{assert.equal(supplierInvoiceEnabled({}),false);assert.throws(()=>parseInvoice({...input,confirmed:true,invoiceDate:"2026-02-30"},now.slice(0,10)));assert.throws(()=>parseInvoice({...input,confirmed:true,statedPence:1.5},now.slice(0,10)));assert.throws(()=>parseInvoiceReview({id:orderId,decision:"pay",note:"Attempt payment",confirmed:true}));});
test("match needs separate owner, exact full receipt and no safety hold",async()=>{
 const {sql,db,receipt}=fixture();try{
 assert.equal((await listInvoiceOrders(db)).length,1);
 const i=await submitSupplierInvoice(db,input,maker,now);assert.equal(i.approvedPence,5000);
 await assert.rejects(submitSupplierInvoice(db,input,maker,now),/Duplicate invoice/);
 assert.equal((await listInvoiceOrders(db)).length,0);
 await assert.rejects(reviewSupplierInvoice(db,i.id,"matched","Full evidence",owner,now),/Independent review/);
 receipt();
 await assert.rejects(reviewSupplierInvoice(db,i.id,"matched","Own review",maker,now),/Independent review/);
 sql.exec("INSERT INTO commerce_safety_cases VALUES('KAL-POLO-BONE')");
 await assert.rejects(reviewSupplierInvoice(db,i.id,"matched","Safety hold",owner,now),/Independent review/);
 sql.exec("DELETE FROM commerce_safety_cases");
 const matched=await reviewSupplierInvoice(db,i.id,"matched","Independent full evidence",owner,now);assert.equal(matched.decision,"matched");assert.equal(matched.receiptId,"r");
 await assert.rejects(reviewSupplierInvoice(db,i.id,"exception","Duplicate review",owner,now),/Independent review/);
 assert.equal((await listSupplierInvoices(db)).length,1);
 }finally{sql.close();}
});
test("mismatched amount can only record exception",async()=>{const {sql,db,receipt}=fixture();try{receipt();const i=await submitSupplierInvoice(db,{...input,statedPence:6000},maker,now);await assert.rejects(reviewSupplierInvoice(db,i.id,"matched","Incorrect amount",owner,now));const r=await reviewSupplierInvoice(db,i.id,"exception","Investigate discrepancy",owner,now);assert.equal(r.decision,"exception");assert.equal(r.receiptId,null);}finally{sql.close();}});
test("owner and origin checks before database and disabled feature",async()=>{
 const {default:worker}=await import("../dist/server/index.js");const call=(headers={})=>worker.fetch(new Request("http://localhost/api/admin/supplier-invoices",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json",...headers},body:"{}"}),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["ADMIN_EMAILS","PRODUCTION_EMAILS","KALETHON_SUPPLIER_INVOICE_EVIDENCE_ENABLED"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{process.env.ADMIN_EMAILS=owner;process.env.PRODUCTION_EMAILS=maker;delete process.env.KALETHON_SUPPLIER_INVOICE_EVIDENCE_ENABLED;assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":owner,Origin:"https://foreign.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":owner})).status,503);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
