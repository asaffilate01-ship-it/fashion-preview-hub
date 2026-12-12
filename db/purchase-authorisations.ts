import type {PurchaseInput,PurchasePins,PurchaseRequest} from "@/lib/purchase-authorisations";
type Row={id:string;input_json:string;pins_json:string;requested_by:string;requested_at:string;decision:"approved"|"rejected"|null;reviewed_by:string|null;reviewed_at:string|null;note:string|null};
const read=(r:Row):PurchaseRequest=>({id:r.id,input:JSON.parse(r.input_json),pins:JSON.parse(r.pins_json),requestedBy:r.requested_by,requestedAt:r.requested_at,decision:r.decision,reviewedBy:r.reviewed_by,reviewedAt:r.reviewed_at,reviewNote:r.note});
const select="SELECT p.*,r.decision,r.reviewed_by,r.reviewed_at,r.note FROM commerce_purchase_authorisations p LEFT JOIN commerce_purchase_reviews r ON r.request_id=p.id";
export async function listPurchaseRequests(db:D1Database){return ((await db.prepare(select+" ORDER BY p.requested_at DESC,p.id LIMIT 100").all<Row>()).results??[]).map(read);}
export async function getPurchaseRequest(db:D1Database,id:string){const r=await db.prepare(select+" WHERE p.id=?").bind(id).first<Row>();return r?read(r):null;}
// Exact, latest revisions and status must still match inside the same write statement.
function dependencies(p:PurchasePins,now:string){
 const sql="EXISTS (SELECT 1 FROM commerce_factory_record_revisions c WHERE c.record_id=? AND c.version=? AND c.kind='costing' AND c.status='reviewed' AND json_extract(c.details_json,'$.supplierId')=? AND json_extract(c.details_json,'$.sampleId')=? AND json_extract(c.details_json,'$._supplierVersion')=printf('%d',?) AND json_extract(c.details_json,'$._sampleVersion')=printf('%d',?) AND json_extract(c.details_json,'$.validUntil')>=? AND NOT EXISTS (SELECT 1 FROM commerce_factory_record_revisions n WHERE n.record_id=c.record_id AND n.version>c.version)) AND EXISTS (SELECT 1 FROM commerce_factory_record_revisions s WHERE s.record_id=? AND s.version=? AND s.kind='supplier' AND s.status='reviewed' AND json_extract(s.details_json,'$.validUntil')>=? AND NOT EXISTS (SELECT 1 FROM commerce_factory_record_revisions n WHERE n.record_id=s.record_id AND n.version>s.version)) AND EXISTS (SELECT 1 FROM commerce_manufacturing_sample_revisions a WHERE a.sample_id=? AND a.version=? AND a.status='sample-approved' AND NOT EXISTS (SELECT 1 FROM commerce_manufacturing_sample_revisions n WHERE n.sample_id=a.sample_id AND n.version>a.version))";
 return {sql,args:[p.costingId,p.costingVersion,p.supplierId,p.sampleId,p.supplierVersion,p.sampleVersion,now.slice(0,10),p.supplierId,p.supplierVersion,now.slice(0,10),p.sampleId,p.sampleVersion]};
}
export async function submitPurchaseRequest(db:D1Database,input:PurchaseInput,pins:PurchasePins,actor:string,now:string){
 const id=crypto.randomUUID(),email=actor.trim().toLowerCase(),deps=dependencies(pins,now);
 if(!email||input.costingId!==pins.costingId||input.costingVersion!==pins.costingVersion||input.breakdown.reduce((n,l)=>n+l.quantity,0)!==pins.quantity)throw Error("Invalid purchase request.");
 const saved=await db.prepare("INSERT INTO commerce_purchase_authorisations (id,costing_id,costing_version,supplier_id,supplier_version,sample_id,sample_version,input_json,pins_json,requested_by,requested_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE "+deps.sql+" ON CONFLICT DO NOTHING").bind(id,pins.costingId,pins.costingVersion,pins.supplierId,pins.supplierVersion,pins.sampleId,pins.sampleVersion,JSON.stringify(input),JSON.stringify(pins),email,now,...deps.args).run();
 if(saved.meta?.changes!==1)throw Error("Costing already submitted or evidence changed. Refresh and reconcile.");
 return getPurchaseRequest(db,id);
}
export async function reviewPurchaseRequest(db:D1Database,request:PurchaseRequest,review:{decision:"approved"|"rejected";note:string},actor:string,now:string){
 const email=actor.trim().toLowerCase(),deps=dependencies(request.pins,now);
 if(!email||request.requestedBy===email||request.decision)throw Error("Independent review required.");
 const current=review.decision==="approved"?" AND p.input_json=? AND p.pins_json=? AND "+deps.sql:"";
 const args:(string|number)[]=[review.decision,review.note,email,now,request.id,email,request.id];
 if(review.decision==="approved")args.push(JSON.stringify(request.input),JSON.stringify(request.pins),...deps.args);
 const saved=await db.prepare("INSERT INTO commerce_purchase_reviews (request_id,decision,note,reviewed_by,reviewed_at) SELECT p.id,?,?,?,? FROM commerce_purchase_authorisations p WHERE p.id=? AND lower(trim(p.requested_by))<>? AND NOT EXISTS (SELECT 1 FROM commerce_purchase_reviews WHERE request_id=?)"+current).bind(...args).run();
 if(saved.meta?.changes!==1)throw Error("Independent review required or evidence changed. Refresh and reconcile.");
 return getPurchaseRequest(db,request.id);
}
