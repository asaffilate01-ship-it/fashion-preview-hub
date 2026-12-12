import type {ReceiptReleaseInput,ReleaseEvidence} from "@/lib/receipt-stock-release";
type Row={id:string;sku:string;product_id:string;option_name:string;size:string;colour:string;stock_on_hand:number;stock_reserved:number;updated_at:string};
export async function listStockReleases(db:D1Database){
 return (await db.prepare("SELECT id,receipt_id,purchase_id,sku,quantity,lot_key,posted_at FROM commerce_receipt_stock_releases ORDER BY posted_at DESC,id DESC LIMIT 100").all()).results??[];
}
// All conditions are repeated in the atomic batch before any movement. A failed INSERT creates no stock.
export async function postReceiptStock(db:D1Database,input:ReceiptReleaseInput,e:ReleaseEvidence,actor:string,now:string){
 const {receipt:r,purchase:p,current:c,inspection:i,design:d}=e;
 const product=await db.prepare("SELECT id,updated_at FROM commerce_products WHERE sku=? AND slug=? AND track_inventory=1").bind(d.sku,d.slug).first<{id:string;updated_at:string}>();
 if(!product)throw Error("Tracked catalogue SKU required.");
 const rows=(await db.prepare("SELECT id,sku,product_id,option_name,size,colour,stock_on_hand,stock_reserved,updated_at FROM commerce_inventory WHERE product_id=?").bind(product.id).all<Row>()).results??[];
 const pool=rows.filter(v=>v.sku===d.sku&&v.size==="All sizes"&&v.option_name!=="Verified size"&&v.stock_on_hand===0&&v.stock_reserved===0);
 const variants=d.sizes.map(size=>rows.find(v=>v.sku===d.sku+"--"+size.replace(/ /g,"-")&&v.size===size&&v.colour===d.colour&&v.option_name==="Verified size"&&Number.isSafeInteger(v.stock_on_hand)&&v.stock_on_hand>=0&&v.stock_reserved===0));
 if(rows.length!==d.sizes.length+1||pool.length!==1||variants.some(v=>!v)||new Set(variants.map(v=>v?.id)).size!==d.sizes.length)throw Error("Complete verified size rows, zero pooled stock and no reservations required.");
 const releaseId=crypto.randomUUID(),lot=r.details.lot.trim().toLowerCase(),email=actor.trim().toLowerCase();
 const latest=(alias:string,table:string,key:string)=>"NOT EXISTS (SELECT 1 FROM "+table+" n WHERE n."+key+"="+alias+"."+key+" AND n.version>"+alias+".version)";
 const q=`INSERT INTO commerce_receipt_stock_releases(id,receipt_id,purchase_id,supplier_id,lot_key,sku,inspection_id,inspection_version,quantity,counts_json,evidence_json,note,actor,posted_at)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?
 WHERE EXISTS(SELECT 1 FROM commerce_purchase_authorisations a JOIN commerce_purchase_reviews v ON v.request_id=a.id
 WHERE a.id=? AND a.costing_id=? AND a.costing_version=? AND a.supplier_id=? AND a.supplier_version=? AND a.sample_id=? AND a.sample_version=?
 AND a.input_json=? AND a.pins_json=? AND v.decision='approved' AND lower(trim(v.reviewed_by))<>lower(trim(a.requested_by)) AND lower(trim(a.requested_by))<>?)
 AND EXISTS(SELECT 1 FROM commerce_warehouse_receipts w JOIN commerce_warehouse_count_reviews t ON t.receipt_id=w.id
 WHERE w.id=? AND w.costing_id=? AND w.costing_version=? AND w.supplier_id=? AND w.sample_id=? AND w.sample_version=? AND w.model=? AND lower(trim(w.lot))=? AND w.quantity=? AND w.planned=? AND t.counted=w.quantity AND t.damaged=0 AND lower(trim(t.reviewed_by))<>lower(trim(w.received_by)) AND lower(trim(w.received_by))<>?
 AND (SELECT COUNT(*) FROM commerce_warehouse_receipts z WHERE z.costing_id=w.costing_id)=1)
 AND EXISTS(SELECT 1 FROM commerce_factory_record_revisions k WHERE k.record_id=? AND k.version=? AND k.kind='costing' AND k.status='reviewed' AND json_extract(k.details_json,'$.validUntil')>=? AND ${latest("k","commerce_factory_record_revisions","record_id")})
 AND EXISTS(SELECT 1 FROM commerce_factory_record_revisions s WHERE s.record_id=? AND s.version=? AND s.kind='supplier' AND s.status='reviewed' AND json_extract(s.details_json,'$.validUntil')>=? AND ${latest("s","commerce_factory_record_revisions","record_id")})
 AND EXISTS(SELECT 1 FROM commerce_manufacturing_sample_revisions m WHERE m.sample_id=? AND m.version=? AND m.status='sample-approved' AND ${latest("m","commerce_manufacturing_sample_revisions","sample_id")})
 AND EXISTS(SELECT 1 FROM commerce_factory_record_revisions i WHERE i.record_id=? AND i.version=? AND i.kind='inspection' AND i.status='reviewed' AND json_extract(i.details_json,'$.decision')='pass' AND ${latest("i","commerce_factory_record_revisions","record_id")})
 AND NOT EXISTS(SELECT 1 FROM commerce_factory_record_revisions x JOIN commerce_factory_record_revisions y ON y.record_id=json_extract(x.details_json,'$.costingId') AND y.kind='costing' WHERE x.kind='inspection' AND json_extract(x.details_json,'$.decision')='fail' AND lower(trim(json_extract(x.details_json,'$.lot')))=? AND json_extract(y.details_json,'$.supplierId')=?)
 AND EXISTS(SELECT 1 FROM commerce_products z WHERE z.id=? AND z.sku=? AND z.slug=? AND z.track_inventory=1 AND z.updated_at=?)
 AND (SELECT COUNT(*) FROM commerce_inventory WHERE product_id=?)=?
 AND NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM commerce_inventory v WHERE v.id=json_extract(j.value,'$.id') AND v.product_id=json_extract(j.value,'$.product_id') AND v.sku=json_extract(j.value,'$.sku') AND v.option_name=json_extract(j.value,'$.option_name') AND v.size=json_extract(j.value,'$.size') AND v.colour=json_extract(j.value,'$.colour') AND v.stock_on_hand=json_extract(j.value,'$.stock_on_hand') AND v.stock_reserved=0 AND v.updated_at=json_extract(j.value,'$.updated_at')))
 AND NOT EXISTS(SELECT 1 FROM commerce_checkout_requests WHERE sku=?)
 AND NOT EXISTS(SELECT 1 FROM commerce_checkout_allocations a JOIN commerce_inventory v ON v.id=a.inventory_id WHERE v.product_id=?)
 ON CONFLICT DO NOTHING`;
 const evidence={costingId:c.costingId,costingVersion:c.costingVersion,supplierVersion:c.supplierVersion,sampleId:c.sampleId,sampleVersion:c.sampleVersion};
 const args=[releaseId,r.id,p.id,c.supplierId,lot,d.sku,i.id,i.version,c.quantity,JSON.stringify(input.counts),JSON.stringify(evidence),input.note,email,now,
 p.id,c.costingId,c.costingVersion,c.supplierId,c.supplierVersion,c.sampleId,c.sampleVersion,JSON.stringify(p.input),JSON.stringify(p.pins),email,
 r.id,c.costingId,c.costingVersion,c.supplierId,c.sampleId,c.sampleVersion,d.sku,lot,c.quantity,c.quantity,email,
 c.costingId,c.costingVersion,now.slice(0,10),c.supplierId,c.supplierVersion,now.slice(0,10),c.sampleId,c.sampleVersion,i.id,i.version,lot,c.supplierId,
 product.id,d.sku,d.slug,product.updated_at,product.id,rows.length,JSON.stringify(rows),d.sku,product.id];
 const statements:D1PreparedStatement[]=[db.prepare(q).bind(...args)];
 for(const v of variants){
  if(!v)throw Error("Missing size.");
  const n=input.counts[v.size];if(!n)continue;
  statements.push(db.prepare("INSERT INTO commerce_inventory_movements(id,inventory_id,movement_type,quantity,reference,note,created_at) SELECT ?,?,'receipt_release',?,?,?,? WHERE EXISTS(SELECT 1 FROM commerce_receipt_stock_releases WHERE id=?)").bind(crypto.randomUUID(),v.id,n,releaseId,"Independent receipt posting by "+email,now,releaseId));
  statements.push(db.prepare("UPDATE commerce_inventory SET stock_on_hand=stock_on_hand+?,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM commerce_receipt_stock_releases WHERE id=?)").bind(n,now,v.id,releaseId));
 }
 const [created]=await db.batch(statements);
 if(created.meta?.changes!==1)throw Error("Release blocked: duplicate, stale evidence, reservations or failed lot. Reconcile before retrying.");
 return {id:releaseId,sku:d.sku,quantity:c.quantity};
}
