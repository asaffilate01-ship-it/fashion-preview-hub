import type {SupplierOrder,SupplierOrderCommand,SupplierOrderState} from "@/lib/supplier-order-policy";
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

// PO preparation and evidence-only recording; reuse the exact purchase dependency guard.
type SupplierRow={id:string;purchase_id:string;reference:string;input_json:string;pins_json:string;prepared_by:string;prepared_at:string;version:number;state:SupplierOrderState;document_ref:string;note:string;actor:string;recorded_at:string};
const supplierRead=(r:SupplierRow):SupplierOrder=>({id:r.id,purchaseId:r.purchase_id,reference:r.reference,input:JSON.parse(r.input_json),pins:JSON.parse(r.pins_json),preparedBy:r.prepared_by,preparedAt:r.prepared_at,version:r.version,state:r.state,lastReference:r.document_ref,lastNote:r.note,lastActor:r.actor,lastAt:r.recorded_at});
const supplierSelect="SELECT s.*,e.version,e.state,e.document_ref,e.note,e.actor,e.recorded_at FROM commerce_supplier_orders s JOIN commerce_supplier_order_events e ON e.order_id=s.id AND NOT EXISTS(SELECT 1 FROM commerce_supplier_order_events n WHERE n.order_id=e.order_id AND n.version>e.version)";
export async function listSupplierOrders(db:D1Database){return ((await db.prepare(supplierSelect+" ORDER BY s.prepared_at DESC,s.id DESC LIMIT 100").all<SupplierRow>()).results??[]).map(supplierRead);}
export async function getSupplierOrder(db:D1Database,id:string){const row=await db.prepare(supplierSelect+" WHERE s.id=?").bind(id).first<SupplierRow>();return row?supplierRead(row):null;}
export async function prepareSupplierOrder(db:D1Database,p:PurchaseRequest,note:string,actor:string,now:string){
 const email=actor.trim().toLowerCase(),id=crypto.randomUUID(),ref="KAL-PO-"+id.toUpperCase(),deps=dependencies(p.pins,now);
 if(!email||p.decision!=="approved"||p.input.deliveryBy<now.slice(0,10))throw Error("Current approved purchase required.");
 const [created,event]=await db.batch([
 db.prepare("INSERT INTO commerce_supplier_orders(id,purchase_id,reference,input_json,pins_json,prepared_by,prepared_at) SELECT ?,a.id,?,a.input_json,a.pins_json,?,? FROM commerce_purchase_authorisations a JOIN commerce_purchase_reviews r ON r.request_id=a.id WHERE a.id=? AND a.input_json=? AND a.pins_json=? AND r.decision='approved' AND lower(trim(a.requested_by))<>lower(trim(r.reviewed_by)) AND "+deps.sql+" ON CONFLICT DO NOTHING").bind(id,ref,email,now,p.id,JSON.stringify(p.input),JSON.stringify(p.pins),...deps.args),
 db.prepare("INSERT INTO commerce_supplier_order_events(order_id,version,state,document_ref,note,actor,recorded_at) SELECT id,1,'prepared',reference,?,?,? FROM commerce_supplier_orders WHERE id=?").bind(note,email,now,id)
 ]);
 if(created.meta?.changes!==1||event.meta?.changes!==1)throw Error("Purchase already prepared or current evidence changed.");
 return getSupplierOrder(db,id);
}
export async function recordSupplierOrderEvent(db:D1Database,order:SupplierOrder,cmd:SupplierOrderCommand,actor:string,now:string){
 const email=actor.trim().toLowerCase();
 if(!email||order.id!==cmd.id||order.version!==cmd.version||order.state==="cancelled"||(cmd.next==="issued-recorded"&&(order.state!=="prepared"||email===order.preparedBy))||(cmd.next==="acknowledged"&&order.state!=="issued-recorded"))throw Error("Independent issuance review or current transition required.");
 const deps=dependencies(order.pins,now);
 let condition="",extra:(string|number)[]=[];
 if(cmd.next==="issued-recorded"){
  if(order.input.deliveryBy<now.slice(0,10))throw Error("Current approved purchase required.");
  condition=" AND lower(trim(s.prepared_by))<>? AND EXISTS(SELECT 1 FROM commerce_purchase_authorisations a JOIN commerce_purchase_reviews r ON r.request_id=a.id WHERE a.id=s.purchase_id AND a.input_json=s.input_json AND a.pins_json=s.pins_json AND r.decision='approved' AND lower(trim(a.requested_by))<>lower(trim(r.reviewed_by))) AND "+deps.sql;
  extra=[email,...deps.args];
 }else if(cmd.next==="cancelled"){
  // Do not obscure actual arrivals or posted stock; use separate incident/reconciliation workflow.
  condition=" AND NOT EXISTS(SELECT 1 FROM commerce_warehouse_receipts w WHERE w.costing_id=?) AND NOT EXISTS(SELECT 1 FROM commerce_receipt_stock_releases r WHERE r.purchase_id=s.purchase_id)";
  extra=[order.pins.costingId];
 }
 const result=await db.prepare("INSERT INTO commerce_supplier_order_events(order_id,version,state,document_ref,note,actor,recorded_at) SELECT s.id,?,?,?,?,?,? FROM commerce_supplier_orders s JOIN commerce_supplier_order_events e ON e.order_id=s.id WHERE s.id=? AND s.input_json=? AND s.pins_json=? AND e.version=? AND e.state=? AND NOT EXISTS(SELECT 1 FROM commerce_supplier_order_events n WHERE n.order_id=s.id AND n.version>e.version)"+condition+" ON CONFLICT DO NOTHING").bind(order.version+1,cmd.next,cmd.documentRef,cmd.note,email,now,order.id,JSON.stringify(order.input),JSON.stringify(order.pins),order.version,order.state,...extra).run();
 if(result.meta?.changes!==1)throw Error("Supplier order changed, evidence expired or physical delivery exists. Reconcile before retry.");
 return getSupplierOrder(db,order.id);
}
