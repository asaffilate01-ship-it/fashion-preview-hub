import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {prepareSupplierOrder,recordSupplierOrderEvent,listSupplierOrders} from "../db/purchase-authorisations.ts";
import {parseSupplierEvent,validateSupplierEvent,supplierOrderRecordingEnabled} from "../lib/supplier-order-policy.ts";
const now="2026-12-13T09:00:00.000Z",owner="owner@example.test",maker="production@example.test";
const id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const pins={costingId:"cost",costingVersion:2,supplierId:"supplier",supplierVersion:3,sampleId:"sample",sampleVersion:4,model:"KAL-POLO-BONE",colourway:"Bone",quantity:5,totalPence:5000,validUntil:"2027-01-01"};
const input={costingId:"cost",costingVersion:2,deliveryBy:"2027-01-01",destinationRef:"Warehouse",termsRef:"Signed",qualityRef:"QC",breakdown:[{label:"M",quantity:5}]};
const p={id,pins,input,decision:"approved",requestedBy:maker,reviewedBy:owner};
function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec("CREATE TABLE commerce_factory_record_revisions(record_id TEXT,version INT,kind TEXT,status TEXT,details_json TEXT);CREATE TABLE commerce_manufacturing_sample_revisions(sample_id TEXT,version INT,status TEXT);CREATE TABLE commerce_warehouse_receipts(costing_id TEXT);CREATE TABLE commerce_receipt_stock_releases(purchase_id TEXT);");
 for(const name of ["20261212_purchase_authorisations.sql","20261213_supplier_order_evidence.sql"])sql.exec(readFileSync(new URL("../db/migrations/"+name,import.meta.url),"utf8"));
 sql.prepare("INSERT INTO commerce_purchase_authorisations VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(id,"cost",2,"supplier",3,"sample",4,JSON.stringify(input),JSON.stringify(pins),maker,now);
 sql.prepare("INSERT INTO commerce_purchase_reviews VALUES(?,?,?,?,?)").run(id,"approved","Independent approval",owner,now);
 const factory=sql.prepare("INSERT INTO commerce_factory_record_revisions VALUES(?,?,?,?,?)");factory.run("cost",2,"costing","reviewed",JSON.stringify({supplierId:"supplier",sampleId:"sample",_supplierVersion:"3",_sampleVersion:"4",validUntil:"2027-01-01"}));factory.run("supplier",3,"supplier","reviewed",JSON.stringify({validUntil:"2027-01-01"}));sql.prepare("INSERT INTO commerce_manufacturing_sample_revisions VALUES(?,?,?)").run("sample",4,"sample-approved");
 const db={prepare(q){const s=sql.prepare(q);const b=(a=[])=>({bind(...v){return b(v)},first:()=>s.get(...a)??null,all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})});return b();},batch(statements){sql.exec("BEGIN");try{const r=statements.map(s=>s.run());sql.exec("COMMIT");return r;}catch(e){sql.exec("ROLLBACK");throw e;}}};
 return {sql,db,factory};
}
const cmd=(o,next)=>parseSupplierEvent({id:o.id,version:o.version,next,documentRef:"SIGNED-REFERENCE",note:"Verified external document against approval",confirmed:true});
test("atomic preparation, independent issuance, acknowledgement and cancellation",async()=>{
 const {sql,db}=fixture();try{
 assert.equal(supplierOrderRecordingEnabled({}),false);
 const prepared=await prepareSupplierOrder(db,p,"Prepare internal review reference",maker,now);assert.equal(prepared.state,"prepared");
 await assert.rejects(prepareSupplierOrder(db,p,"Duplicate reference",maker,now),/already prepared/);
 assert.throws(()=>validateSupplierEvent(prepared,cmd(prepared,"issued-recorded"),maker));
 await assert.rejects(recordSupplierOrderEvent(db,prepared,cmd(prepared,"issued-recorded"),maker,now),/Independent/);
 const issued=await recordSupplierOrderEvent(db,prepared,cmd(prepared,"issued-recorded"),owner,now);assert.equal(issued.state,"issued-recorded");
 await assert.rejects(recordSupplierOrderEvent(db,prepared,cmd(prepared,"issued-recorded"),owner,now),/changed/);
 const ack=await recordSupplierOrderEvent(db,issued,cmd(issued,"acknowledged"),owner,now);assert.equal(ack.version,3);
 sql.prepare("INSERT INTO commerce_warehouse_receipts VALUES(?)").run("cost");
 await assert.rejects(recordSupplierOrderEvent(db,ack,cmd(ack,"cancelled"),owner,now),/physical delivery/);
 sql.exec("DELETE FROM commerce_warehouse_receipts");
 const cancelled=await recordSupplierOrderEvent(db,ack,cmd(ack,"cancelled"),owner,now);assert.equal(cancelled.state,"cancelled");
 assert.equal((await listSupplierOrders(db)).length,1);assert.equal(sql.prepare("SELECT count(*) n FROM commerce_supplier_order_events").get().n,4);
 assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='commerce_orders'").get().n,0);
 }finally{sql.close();}
});
test("stale supplier revisions block issuance and rollback prevents a partial register",async()=>{
 const {sql,db,factory}=fixture();try{
 sql.exec("CREATE TRIGGER fail_prepare BEFORE INSERT ON commerce_supplier_order_events BEGIN SELECT RAISE(ABORT,'rollback test'); END;");
 await assert.rejects(prepareSupplierOrder(db,p,"Prepare review reference",maker,now),/rollback test/);
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_supplier_orders").get().n,0);
 sql.exec("DROP TRIGGER fail_prepare");
 const o=await prepareSupplierOrder(db,p,"Prepare review reference",maker,now);
 factory.run("supplier",4,"supplier","suspended",JSON.stringify({validUntil:"2027-01-01"}));
 await assert.rejects(recordSupplierOrderEvent(db,o,cmd(o,"issued-recorded"),owner,now),/evidence expired/);
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_supplier_order_events").get().n,1);
 }finally{sql.close();}
});
test("supplier order routes fail closed on role, origin and disabled recording",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={})=>worker.fetch(new Request("http://localhost/api/admin/supplier-orders",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json",...headers},body:'{"action":"event","details":{}}'}),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["ADMIN_EMAILS","PRODUCTION_EMAILS","KALETHON_SUPPLIER_ORDER_RECORDING_ENABLED"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{process.env.ADMIN_EMAILS=owner;process.env.PRODUCTION_EMAILS=maker;delete process.env.KALETHON_SUPPLIER_ORDER_RECORDING_ENABLED;assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":maker})).status,403);assert.equal((await call({"oai-authenticated-user-email":owner,Origin:"https://foreign.test"})).status,403);assert.equal((await call({"oai-authenticated-user-email":owner})).status,503);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
