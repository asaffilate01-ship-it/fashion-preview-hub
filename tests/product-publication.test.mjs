import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {featuredProducts} from "../lib/featured-products.ts";
import {publicationFields,parsePublicationInput,publicationEnabled} from "../lib/publication-policy.ts";
import {publicationCandidate,submitPublication,reviewPublication,publishReviewedProduct} from "../db/product-publication.ts";
const d=featuredProducts[0],now="2026-12-12T21:00:00Z",releaseId="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",owner="owner@example.test",maker="merch@example.test";
const input=parsePublicationInput({releaseId,sku:d.sku,references:Object.fromEntries(publicationFields.map(([k])=>[k,"SIGNED-REF"])),note:"Physical product and commercial evidence reviewed",confirmed:true});
function fixture(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE commerce_products(id TEXT PRIMARY KEY,sku TEXT,slug TEXT,image TEXT,active INT,track_inventory INT,price INT,updated_at TEXT);CREATE TABLE commerce_inventory(id TEXT PRIMARY KEY,product_id TEXT,sku TEXT,option_name TEXT,size TEXT,colour TEXT,stock_on_hand INT,stock_reserved INT);CREATE TABLE commerce_inventory_movements(id TEXT,inventory_id TEXT,movement_type TEXT,quantity INT,reference TEXT,created_at TEXT);CREATE TABLE commerce_checkout_requests(sku TEXT);CREATE TABLE commerce_checkout_allocations(inventory_id TEXT);CREATE TABLE commerce_factory_record_revisions(record_id TEXT,version INT,kind TEXT,status TEXT,details_json TEXT);CREATE TABLE commerce_manufacturing_sample_revisions(sample_id TEXT,version INT,status TEXT);");
 for(const file of ["20261212_purchase_authorisations.sql","20261212_receipt_stock_release.sql","20261212_publication.sql"])sql.exec(readFileSync(new URL("../db/migrations/"+file,import.meta.url),"utf8"));
 const counts=Object.fromEntries(d.sizes.map((s,i)=>[s,i===0?5:0]));
 sql.prepare("INSERT INTO commerce_products VALUES(?,?,?,?,?,?,?,?)").run("product",d.sku,d.slug,d.image,0,1,8500,"revision1");
 const inv=sql.prepare("INSERT INTO commerce_inventory VALUES(?,?,?,?,?,?,?,?)");inv.run("pool","product",d.sku,"Core run","All sizes","Standard",0,0);
 for(const [i,size] of d.sizes.entries())inv.run("variant"+i,"product",d.sku+"--"+size.replace(/ /g,"-"),"Verified size",size,d.colour,counts[size],0);
 sql.prepare("INSERT INTO commerce_inventory_movements VALUES(?,?,?,?,?,?)").run("move","variant0","receipt_release",5,releaseId,"2026-12-12T20:00:00Z");
 sql.prepare("INSERT INTO commerce_purchase_authorisations VALUES(?,?,?,?,?,?,?,?,?,?,?)").run("purchase","cost",2,"supplier",3,"sample",4,"{}","{}",maker,now);
 sql.prepare("INSERT INTO commerce_purchase_reviews VALUES(?,?,?,?,?)").run("purchase","approved","approved",owner,now);
 sql.prepare("INSERT INTO commerce_receipt_stock_releases VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(releaseId,"receipt","purchase","supplier","lot",d.sku,"inspection",1,5,JSON.stringify(counts),JSON.stringify({costingId:"cost",costingVersion:2,supplierVersion:3,sampleId:"sample",sampleVersion:4}),"evidence",owner,"2026-12-12T20:00:00Z");
 const factory=sql.prepare("INSERT INTO commerce_factory_record_revisions VALUES(?,?,?,?,?)");factory.run("cost",2,"costing","reviewed",JSON.stringify({validUntil:"2027-01-01",supplierId:"supplier"}));factory.run("supplier",3,"supplier","reviewed",JSON.stringify({validUntil:"2027-01-01"}));factory.run("inspection",1,"inspection","reviewed",JSON.stringify({decision:"pass"}));sql.prepare("INSERT INTO commerce_manufacturing_sample_revisions VALUES(?,?,?)").run("sample",4,"sample-approved");
 const db={prepare(query){const s=sql.prepare(query);const b=(args=[])=>({bind(...a){return b(a)},first:()=>s.get(...args)??null,all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})});return b();},batch(statements){sql.exec("BEGIN");try{const r=statements.map(s=>s.run());sql.exec("COMMIT");return r;}catch(e){sql.exec("ROLLBACK");throw e;}}};
 return {sql,db,factory};
}
test("exact approved stock, independent review and separate atomic publication",async()=>{
 const {sql,db}=fixture();try{
 assert.equal(publicationEnabled({}),false);
 assert.equal(publicationEnabled({KALETHON_PUBLICATION_ENABLED:"true",CHECKOUT_ENABLED:"false"}),true);
 assert.ok(await publicationCandidate(db,d,releaseId,now));
 const q=await submitPublication(db,input,d,maker,now);
 await assert.rejects(submitPublication(db,input,d,maker,now),/Already requested/);
 await assert.rejects(reviewPublication(db,q,d,"approved","Review complete",maker,now),/Independent/);
 await assert.rejects(publishReviewedProduct(db,q,d,owner,"Final approval evidence",now),/Independent/);
 const approved=await reviewPublication(db,q,d,"approved","Independent evidence check",owner,now);
 assert.equal(sql.prepare("SELECT active FROM commerce_products").get().active,0);
 sql.exec("UPDATE commerce_inventory SET stock_reserved=1 WHERE id='variant0'");
 await assert.rejects(publishReviewedProduct(db,approved,d,owner,"Final approval evidence",now),/Publication blocked/);
 sql.exec("UPDATE commerce_inventory SET stock_reserved=0 WHERE id='variant0'");
 assert.equal((await publishReviewedProduct(db,approved,d,owner,"Final approval evidence",now)).sku,d.sku);
 assert.equal(sql.prepare("SELECT active FROM commerce_products").get().active,1);
 assert.equal(sql.prepare("SELECT SUM(stock_on_hand) n FROM commerce_inventory").get().n,5);
 sql.exec("UPDATE commerce_products SET active=0");
 await assert.rejects(publishReviewedProduct(db,approved,d,owner,"Final approval evidence",now),/Publication blocked/);
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_publication_events").get().n,1);
 }finally{sql.close();}
});
test("failed lot, missing movement, stale revision, and rollback block publication",async()=>{
 const {sql,db,factory}=fixture();try{
 const q=await submitPublication(db,input,d,maker,now);
 factory.run("failure",1,"inspection","quarantined",JSON.stringify({decision:"fail",lot:" LOT ",costingId:"cost"}));
 await assert.rejects(reviewPublication(db,q,d,"approved","Review evidence",owner,now),/current evidence/);
 sql.exec("DELETE FROM commerce_factory_record_revisions WHERE record_id='failure'");
 const a=await reviewPublication(db,q,d,"approved","Review evidence",owner,now);
 sql.exec("UPDATE commerce_products SET updated_at='changed'");
 await assert.rejects(publishReviewedProduct(db,a,d,owner,"Release evidence",now),/Publication blocked/);
 sql.exec("UPDATE commerce_products SET updated_at='revision1'; CREATE TRIGGER fail_publish BEFORE UPDATE OF active ON commerce_products BEGIN SELECT RAISE(ABORT,'rollback test'); END;");
 await assert.rejects(publishReviewedProduct(db,a,d,owner,"Release evidence",now),/rollback test/);
 assert.equal(sql.prepare("SELECT count(*) n FROM commerce_publication_events").get().n,0);
 assert.equal(sql.prepare("SELECT active FROM commerce_products").get().active,0);
 }finally{sql.close();}
});
test("publication endpoint denies anonymous, non-owner activation and missing maintenance flags",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=(headers={})=>worker.fetch(new Request("http://localhost/api/admin/publication",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json",...headers},body:'{"action":"publish","details":{}}'}),{},{waitUntil(){},passThroughOnException(){}});
 const keys=["ADMIN_EMAILS","MERCHANDISING_EMAILS","KALETHON_PUBLICATION_ENABLED"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{process.env.ADMIN_EMAILS=owner;process.env.MERCHANDISING_EMAILS=maker;delete process.env.KALETHON_PUBLICATION_ENABLED;assert.equal((await call()).status,403);assert.equal((await call({"oai-authenticated-user-email":maker})).status,403);assert.equal((await call({"oai-authenticated-user-email":owner})).status,503);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
