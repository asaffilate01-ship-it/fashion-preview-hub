import type {Receipt,ReceiptInput,CountReview} from "@/lib/warehouse-receipts";
export const receiptDDL=[
 "CREATE TABLE IF NOT EXISTS commerce_warehouse_receipts (id TEXT PRIMARY KEY, supplier_id TEXT NOT NULL, costing_id TEXT NOT NULL, costing_version INTEGER NOT NULL, sample_id TEXT NOT NULL, model TEXT NOT NULL, planned INTEGER NOT NULL CHECK(planned>0), delivery_ref TEXT NOT NULL, line_ref TEXT NOT NULL, lot TEXT NOT NULL, location TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0 AND quantity<=100000), report_ref TEXT NOT NULL, received_by TEXT NOT NULL, received_at TEXT NOT NULL)",
 "CREATE UNIQUE INDEX IF NOT EXISTS commerce_receipt_delivery_line ON commerce_warehouse_receipts(supplier_id,lower(trim(delivery_ref)),lower(trim(line_ref)))",
 "CREATE INDEX IF NOT EXISTS commerce_receipt_costing ON commerce_warehouse_receipts(costing_id,received_at)",
 "CREATE TABLE IF NOT EXISTS commerce_warehouse_count_reviews (receipt_id TEXT PRIMARY KEY REFERENCES commerce_warehouse_receipts(id), counted INTEGER NOT NULL CHECK(counted>=0 AND counted<=100000), damaged INTEGER NOT NULL CHECK(damaged>=0 AND damaged<=counted), note TEXT NOT NULL, reviewed_by TEXT NOT NULL, reviewed_at TEXT NOT NULL)"
] as const;
export async function ensureReceiptSchema(db:D1Database){for(const statement of receiptDDL)await db.prepare(statement).run();}
type Row={id:string;supplier_id:string;costing_id:string;costing_version:number;sample_id:string;model:string;planned:number;delivery_ref:string;line_ref:string;lot:string;location:string;quantity:number;report_ref:string;received_by:string;received_at:string;reviewed_by:string|null;reviewed_at:string|null;counted:number|null;damaged:number|null;note:string|null;total_reported:number};
const select="SELECT r.*,v.reviewed_by,v.reviewed_at,v.counted,v.damaged,v.note,(SELECT SUM(t.quantity) FROM commerce_warehouse_receipts t WHERE t.costing_id=r.costing_id) AS total_reported FROM commerce_warehouse_receipts r LEFT JOIN commerce_warehouse_count_reviews v ON v.receipt_id=r.id";
function read(r:Row):Receipt{return {id:r.id,supplierId:r.supplier_id,costingVersion:r.costing_version,sampleId:r.sample_id,model:r.model,planned:r.planned,details:{costingId:r.costing_id,deliveryRef:r.delivery_ref,lineRef:r.line_ref,lot:r.lot,location:r.location,quantity:r.quantity,reportRef:r.report_ref},receivedBy:r.received_by,receivedAt:r.received_at,reviewedBy:r.reviewed_by,reviewedAt:r.reviewed_at,counted:r.counted,damaged:r.damaged,reviewNote:r.note,totalReported:r.total_reported};}
export async function listReceipts(db:D1Database){return ((await db.prepare(select+" ORDER BY r.received_at DESC,r.id LIMIT 100").all<Row>()).results??[]).map(read);}
export async function getReceipt(db:D1Database,id:string){const row=await db.prepare(select+" WHERE r.id=?").bind(id).first<Row>();return row?read(row):null;}
export async function recordReceipt(db:D1Database,input:ReceiptInput,link:{supplierId:string;costingVersion:number;sampleId:string;model:string;planned:number},actor:string,now:string){
 const id=crypto.randomUUID(),email=actor.trim().toLowerCase();
 // Record an arrival against the reviewed cost snapshot. Receipt creation does not imply supplier or sample approval is still current.
 const result=await db.prepare("INSERT INTO commerce_warehouse_receipts (id,supplier_id,costing_id,costing_version,sample_id,model,planned,delivery_ref,line_ref,lot,location,quantity,report_ref,received_by,received_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM commerce_factory_record_revisions c WHERE c.record_id=? AND c.version=? AND c.kind='costing' AND c.status='reviewed' AND json_extract(c.details_json,'$.supplierId')=? AND json_extract(c.details_json,'$.sampleId')=? AND CAST(json_extract(c.details_json,'$.quantity') AS INTEGER)=?) AND NOT EXISTS (SELECT 1 FROM commerce_factory_record_revisions n WHERE n.record_id=? AND n.version>?) ON CONFLICT DO NOTHING").bind(id,link.supplierId,input.costingId,link.costingVersion,link.sampleId,link.model,link.planned,input.deliveryRef,input.lineRef,input.lot,input.location,input.quantity,input.reportRef,email,now,input.costingId,link.costingVersion,link.supplierId,link.sampleId,link.planned,input.costingId,link.costingVersion).run();
 if(result.meta?.changes!==1)throw Error("Delivery line already recorded or costing changed. Refresh before creating a receipt.");
 return getReceipt(db,id);
}
export async function recordCountReview(db:D1Database,id:string,input:CountReview,actor:string,now:string){
 const email=actor.trim().toLowerCase();
 const result=await db.prepare("INSERT INTO commerce_warehouse_count_reviews (receipt_id,counted,damaged,note,reviewed_by,reviewed_at) SELECT id,?,?,?,?,? FROM commerce_warehouse_receipts WHERE id=? AND lower(trim(received_by))<>? AND NOT EXISTS (SELECT 1 FROM commerce_warehouse_count_reviews WHERE receipt_id=?)").bind(input.counted,input.damaged,input.note,email,now,id,email,id).run();
 if(result.meta?.changes!==1)throw Error("Independent review required, or receipt already reviewed. Refresh the register.");
 return getReceipt(db,id);
}
