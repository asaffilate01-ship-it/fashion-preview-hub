import type {FeaturedProduct} from "@/lib/featured-products";
import type {PublicationInput,PublicationCandidate,PublicationRequest} from "@/lib/publication-policy";
type Row={id:string;product_id:string;sku:string;product_revision:string;release_id:string;price:number;quantity:number;references_json:string;note:string;requested_by:string;requested_at:string;decision:"approved"|"rejected"|null;reviewed_by:string|null;reviewed_at:string|null;review_note:string|null;published_at:string|null;published_by:string|null};
const read=(r:Row):PublicationRequest=>({id:r.id,candidate:{productId:r.product_id,sku:r.sku,revision:r.product_revision,releaseId:r.release_id,price:r.price,quantity:r.quantity},references:JSON.parse(r.references_json),note:r.note,requestedBy:r.requested_by,requestedAt:r.requested_at,decision:r.decision,reviewedBy:r.reviewed_by,reviewedAt:r.reviewed_at,reviewNote:r.review_note,publishedAt:r.published_at,publishedBy:r.published_by});
const select="SELECT q.*,v.decision,v.reviewed_by,v.reviewed_at,v.note AS review_note,e.published_at,e.actor AS published_by FROM commerce_publication_requests q LEFT JOIN commerce_publication_reviews v ON v.request_id=q.id LEFT JOIN commerce_publication_events e ON e.request_id=q.id";
export async function listPublicationRequests(db:D1Database){return ((await db.prepare(select+" ORDER BY q.requested_at DESC,q.id DESC LIMIT 100").all<Row>()).results??[]).map(read);}
export async function getPublicationRequest(db:D1Database,id:string){const r=await db.prepare(select+" WHERE q.id=?").bind(id).first<Row>();return r?read(r):null;}
// One complete, previously posted and fully unsold receipt only. This SQL is repeated
// inside publication and approval writes; current evidence cannot be substituted.
function eligible(d:FeaturedProduct,releaseId:string,now:string){
 const latest=(a:string,table:string,key:string)=>"NOT EXISTS(SELECT 1 FROM "+table+" n WHERE n."+key+"="+a+"."+key+" AND n.version>"+a+".version)";
 const query=`FROM commerce_products p JOIN commerce_receipt_stock_releases r ON r.sku=p.sku
 WHERE p.sku=? AND p.slug=? AND p.image=? AND p.active=0 AND p.track_inventory=1 AND typeof(p.price)='integer' AND p.price>0 AND p.price<=100000000
 AND r.id=? AND (SELECT COUNT(*) FROM commerce_receipt_stock_releases z WHERE z.sku=p.sku)=1
 AND NOT EXISTS(SELECT 1 FROM commerce_publication_events e WHERE e.release_id=r.id)
 AND EXISTS(SELECT 1 FROM commerce_purchase_authorisations a JOIN commerce_purchase_reviews v ON v.request_id=a.id WHERE a.id=r.purchase_id AND a.costing_id=json_extract(r.evidence_json,'$.costingId') AND a.costing_version=json_extract(r.evidence_json,'$.costingVersion') AND a.supplier_id=r.supplier_id AND a.supplier_version=json_extract(r.evidence_json,'$.supplierVersion') AND a.sample_id=json_extract(r.evidence_json,'$.sampleId') AND a.sample_version=json_extract(r.evidence_json,'$.sampleVersion') AND v.decision='approved' AND lower(trim(v.reviewed_by))<>lower(trim(a.requested_by)))
 AND EXISTS(SELECT 1 FROM commerce_factory_record_revisions c WHERE c.record_id=json_extract(r.evidence_json,'$.costingId') AND c.version=json_extract(r.evidence_json,'$.costingVersion') AND c.kind='costing' AND c.status='reviewed' AND json_extract(c.details_json,'$.validUntil')>=? AND ${latest("c","commerce_factory_record_revisions","record_id")})
 AND EXISTS(SELECT 1 FROM commerce_factory_record_revisions s WHERE s.record_id=r.supplier_id AND s.version=json_extract(r.evidence_json,'$.supplierVersion') AND s.kind='supplier' AND s.status='reviewed' AND json_extract(s.details_json,'$.validUntil')>=? AND ${latest("s","commerce_factory_record_revisions","record_id")})
 AND EXISTS(SELECT 1 FROM commerce_manufacturing_sample_revisions m WHERE m.sample_id=json_extract(r.evidence_json,'$.sampleId') AND m.version=json_extract(r.evidence_json,'$.sampleVersion') AND m.status='sample-approved' AND ${latest("m","commerce_manufacturing_sample_revisions","sample_id")})
 AND EXISTS(SELECT 1 FROM commerce_factory_record_revisions i WHERE i.record_id=r.inspection_id AND i.version=r.inspection_version AND i.kind='inspection' AND i.status='reviewed' AND json_extract(i.details_json,'$.decision')='pass' AND ${latest("i","commerce_factory_record_revisions","record_id")})
 AND NOT EXISTS(SELECT 1 FROM commerce_factory_record_revisions x JOIN commerce_factory_record_revisions y ON y.record_id=json_extract(x.details_json,'$.costingId') AND y.kind='costing' WHERE x.kind='inspection' AND json_extract(x.details_json,'$.decision')='fail' AND lower(trim(json_extract(x.details_json,'$.lot')))=r.lot_key AND json_extract(y.details_json,'$.supplierId')=r.supplier_id)
 AND json_type(r.counts_json)='object' AND (SELECT COUNT(*) FROM json_each(r.counts_json))=? AND (SELECT SUM(value) FROM json_each(r.counts_json))=r.quantity
 AND NOT EXISTS(SELECT 1 FROM json_each(r.counts_json) n WHERE n.type<>'integer' OR n.value<0 OR n.value>100000 OR n.key NOT IN(SELECT value FROM json_each(?)))
 AND (SELECT COUNT(*) FROM commerce_inventory WHERE product_id=p.id)=?
 AND EXISTS(SELECT 1 FROM commerce_inventory v WHERE v.product_id=p.id AND v.sku=p.sku AND v.size='All sizes' AND v.option_name<>'Verified size' AND v.stock_on_hand=0 AND v.stock_reserved=0)
 AND NOT EXISTS(SELECT 1 FROM json_each(r.counts_json) n WHERE NOT EXISTS(SELECT 1 FROM commerce_inventory v WHERE v.product_id=p.id AND v.sku=p.sku||'--'||replace(n.key,' ','-') AND v.size=n.key AND v.colour=? AND v.option_name='Verified size' AND v.stock_on_hand=n.value AND v.stock_reserved=0 AND COALESCE((SELECT SUM(w.quantity) FROM commerce_inventory_movements w WHERE w.inventory_id=v.id AND w.movement_type='receipt_release' AND w.reference=r.id),0)=n.value))
 AND NOT EXISTS(SELECT 1 FROM commerce_inventory_movements w JOIN commerce_inventory v ON v.id=w.inventory_id WHERE v.product_id=p.id AND w.created_at>=r.posted_at AND (w.movement_type<>'receipt_release' OR w.reference IS NULL OR w.reference<>r.id))
 AND NOT EXISTS(SELECT 1 FROM commerce_checkout_requests WHERE sku=p.sku OR sku IN(SELECT 'variant:'||sku FROM commerce_inventory WHERE product_id=p.id))
 AND NOT EXISTS(SELECT 1 FROM commerce_checkout_allocations a JOIN commerce_inventory v ON v.id=a.inventory_id WHERE v.product_id=p.id)`;
 return {query,args:[d.sku,d.slug,d.image,releaseId,now.slice(0,10),now.slice(0,10),d.sizes.length,JSON.stringify(d.sizes),d.sizes.length+1,d.colour]};
}
export async function publicationCandidate(db:D1Database,d:FeaturedProduct,releaseId:string,now:string){
 const e=eligible(d,releaseId,now);
 return db.prepare("SELECT p.id AS productId,p.sku,p.updated_at AS revision,r.id AS releaseId,p.price,r.quantity "+e.query).bind(...e.args).first<PublicationCandidate>();
}
function unchanged(candidate:PublicationCandidate,d:FeaturedProduct,now:string){
 const e=eligible(d,candidate.releaseId,now);
 return {sql:"EXISTS(SELECT 1 "+e.query+" AND p.id=? AND p.updated_at=? AND p.price=? AND r.quantity=?)",args:[...e.args,candidate.productId,candidate.revision,candidate.price,candidate.quantity]};
}
export async function submitPublication(db:D1Database,input:PublicationInput,d:FeaturedProduct,actor:string,now:string){
 const candidate=await publicationCandidate(db,d,input.releaseId,now);
 if(!candidate||input.sku!==candidate.sku)throw Error("No eligible inactive product and full posted receipt match. Reconcile evidence and stock.");
 const e=unchanged(candidate,d,now),id=crypto.randomUUID();
 const result=await db.prepare("INSERT INTO commerce_publication_requests(id,product_id,sku,product_revision,release_id,price,quantity,references_json,note,requested_by,requested_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE "+e.sql+" ON CONFLICT DO NOTHING").bind(id,candidate.productId,candidate.sku,candidate.revision,candidate.releaseId,candidate.price,candidate.quantity,JSON.stringify(input.references),input.note,actor.trim().toLowerCase(),now,...e.args).run();
 if(result.meta?.changes!==1)throw Error("Already requested or evidence changed. Refresh and reconcile.");
 return getPublicationRequest(db,id);
}
export async function reviewPublication(db:D1Database,q:PublicationRequest,d:FeaturedProduct,decision:"approved"|"rejected",note:string,actor:string,now:string){
 const email=actor.trim().toLowerCase();
 if(!email||email===q.requestedBy||q.decision)throw Error("Independent review required.");
 const e=unchanged(q.candidate,d,now),extra=decision==="approved"?" AND "+e.sql:"";
 const result=await db.prepare("INSERT INTO commerce_publication_reviews(request_id,decision,note,reviewed_by,reviewed_at) SELECT id,?,?,?,? FROM commerce_publication_requests WHERE id=? AND lower(trim(requested_by))<>? AND NOT EXISTS(SELECT 1 FROM commerce_publication_reviews WHERE request_id=?)"+extra+" ON CONFLICT DO NOTHING").bind(decision,note,email,now,q.id,email,q.id,...(decision==="approved"?e.args:[])).run();
 if(result.meta?.changes!==1)throw Error("Independent review or current evidence missing.");
 return getPublicationRequest(db,q.id);
}
export async function publishReviewedProduct(db:D1Database,q:PublicationRequest,d:FeaturedProduct,actor:string,note:string,now:string){
 const email=actor.trim().toLowerCase();
 if(q.decision!=="approved"||q.publishedAt||!q.reviewedBy||email===q.requestedBy||!email)throw Error("Independent approved request required.");
 const e=unchanged(q.candidate,d,now),id=crypto.randomUUID();
 const [created,updated]=await db.batch([
 db.prepare("INSERT INTO commerce_publication_events(id,request_id,release_id,actor,note,published_at) SELECT ?,q.id,q.release_id,?,?,? FROM commerce_publication_requests q JOIN commerce_publication_reviews v ON v.request_id=q.id WHERE q.id=? AND q.product_id=? AND q.product_revision=? AND q.release_id=? AND q.price=? AND q.quantity=? AND v.decision='approved' AND lower(trim(v.reviewed_by))<>lower(trim(q.requested_by)) AND lower(trim(q.requested_by))<>? AND "+e.sql+" ON CONFLICT DO NOTHING").bind(id,email,note,now,q.id,q.candidate.productId,q.candidate.revision,q.candidate.releaseId,q.candidate.price,q.candidate.quantity,email,...e.args),
 db.prepare("UPDATE commerce_products SET active=1,updated_at=? WHERE id=? AND active=0 AND updated_at=? AND EXISTS(SELECT 1 FROM commerce_publication_events WHERE id=?)").bind(now,q.candidate.productId,q.candidate.revision,id)
 ]);
 if(created.meta?.changes!==1||updated.meta?.changes!==1)throw Error("Publication blocked: stale, duplicate or incomplete evidence.");
 return {sku:q.candidate.sku,eventId:id};
}
