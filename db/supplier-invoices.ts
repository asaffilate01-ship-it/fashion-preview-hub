import type {InvoiceInput,SupplierInvoice} from "@/lib/supplier-invoice";
const projection="i.id,i.order_id AS orderId,i.order_reference AS orderReference,i.supplier_id AS supplierId,i.invoice_reference AS invoiceReference,i.invoice_date AS invoiceDate,i.stated_pence AS statedPence,i.approved_pence AS approvedPence,i.quantity,i.basis_reference AS basisReference,i.note,i.submitted_by AS submittedBy,i.submitted_at AS submittedAt,r.decision,r.note AS reviewNote,r.reviewed_by AS reviewedBy,r.reviewed_at AS reviewedAt,r.receipt_id AS receiptId";
const select="SELECT "+projection+" FROM commerce_supplier_invoice_evidence i LEFT JOIN commerce_supplier_invoice_reviews r ON r.invoice_id=i.id";
export async function listSupplierInvoices(db:D1Database){return (await db.prepare(select+" ORDER BY i.submitted_at DESC,i.id DESC LIMIT 100").all<SupplierInvoice>()).results??[];}
export async function listInvoiceOrders(db:D1Database){
 return (await db.prepare("SELECT s.id,s.reference,json_extract(s.pins_json,'$.totalPence') AS approvedPence,json_extract(s.pins_json,'$.quantity') AS quantity FROM commerce_supplier_orders s JOIN commerce_supplier_order_events e ON e.order_id=s.id WHERE e.state='acknowledged' AND NOT EXISTS(SELECT 1 FROM commerce_supplier_order_events n WHERE n.order_id=s.id AND n.version>e.version) AND NOT EXISTS(SELECT 1 FROM commerce_supplier_invoice_evidence i WHERE i.order_id=s.id) ORDER BY s.prepared_at DESC LIMIT 100").all<{id:string;reference:string;approvedPence:number;quantity:number}>()).results??[];
}
export async function getSupplierInvoice(db:D1Database,id:string){return db.prepare(select+" WHERE i.id=?").bind(id).first<SupplierInvoice>();}
export async function submitSupplierInvoice(db:D1Database,input:InvoiceInput,actor:string,now:string){
 const email=actor.trim().toLowerCase(),id=crypto.randomUUID();
 if(!email)throw Error("Staff identity required.");
 const r=await db.prepare(`INSERT INTO commerce_supplier_invoice_evidence(id,order_id,order_reference,supplier_id,invoice_reference,invoice_date,stated_pence,approved_pence,quantity,basis_reference,note,submitted_by,submitted_at)
 SELECT ?,s.id,s.reference,json_extract(s.pins_json,'$.supplierId'),?,?,?,json_extract(s.pins_json,'$.totalPence'),json_extract(s.pins_json,'$.quantity'),?,?,?,?
 FROM commerce_supplier_orders s JOIN commerce_supplier_order_events e ON e.order_id=s.id JOIN commerce_purchase_authorisations a ON a.id=s.purchase_id JOIN commerce_purchase_reviews v ON v.request_id=a.id
 WHERE s.id=? AND e.state='acknowledged' AND NOT EXISTS(SELECT 1 FROM commerce_supplier_order_events n WHERE n.order_id=s.id AND n.version>e.version)
 AND a.pins_json=s.pins_json AND a.input_json=s.input_json AND v.decision='approved' AND lower(trim(v.reviewed_by))<>lower(trim(a.requested_by))
 AND typeof(json_extract(s.pins_json,'$.totalPence'))='integer' AND json_extract(s.pins_json,'$.totalPence')>0 AND typeof(json_extract(s.pins_json,'$.quantity'))='integer' AND json_extract(s.pins_json,'$.quantity')>0
 ON CONFLICT DO NOTHING`).bind(id,input.invoiceReference,input.invoiceDate,input.statedPence,input.basisReference,input.note,email,now,input.orderId).run();
 if(r.meta?.changes!==1)throw Error("Duplicate invoice, unavailable acknowledged order or mismatched purchase evidence.");
 return getSupplierInvoice(db,id);
}
export async function reviewSupplierInvoice(db:D1Database,id:string,decision:"matched"|"exception",note:string,actor:string,now:string){
 const email=actor.trim().toLowerCase();if(!email)throw Error("Staff identity required.");
 // Exception recording is available without receipt or amount match.
 // A match is limited to one full, independently counted, posted receipt, exact PO cost basis and no SKU safety withdrawal.
 const source=decision==="matched"?`
 SELECT i.id,'matched',r.receipt_id,?,?,? FROM commerce_supplier_invoice_evidence i
 JOIN commerce_supplier_orders s ON s.id=i.order_id
 JOIN commerce_supplier_order_events e ON e.order_id=s.id
 JOIN commerce_purchase_authorisations a ON a.id=s.purchase_id
 JOIN commerce_purchase_reviews v ON v.request_id=a.id
 JOIN commerce_receipt_stock_releases r ON r.purchase_id=a.id
 JOIN commerce_warehouse_receipts w ON w.id=r.receipt_id
 JOIN commerce_warehouse_count_reviews c ON c.receipt_id=w.id
 WHERE i.id=? AND lower(trim(i.submitted_by))<>? AND i.stated_pence=i.approved_pence
 AND s.reference=i.order_reference AND s.pins_json=a.pins_json AND s.input_json=a.input_json
 AND e.state='acknowledged' AND NOT EXISTS(SELECT 1 FROM commerce_supplier_order_events n WHERE n.order_id=s.id AND n.version>e.version)
 AND v.decision='approved' AND lower(trim(a.requested_by))<>lower(trim(v.reviewed_by))
 AND json_extract(s.pins_json,'$.totalPence')=i.approved_pence AND json_extract(s.pins_json,'$.quantity')=i.quantity AND a.supplier_id=i.supplier_id AND r.supplier_id=i.supplier_id
 AND r.quantity=i.quantity AND w.quantity=i.quantity AND w.planned=i.quantity AND w.supplier_id=i.supplier_id
 AND w.costing_id=a.costing_id AND w.costing_version=a.costing_version AND w.sample_id=a.sample_id AND w.sample_version=a.sample_version
 AND c.counted=w.quantity AND c.damaged=0 AND lower(trim(c.reviewed_by))<>lower(trim(w.received_by))
 AND (SELECT COUNT(*) FROM commerce_warehouse_receipts t WHERE t.costing_id=a.costing_id)=1
 AND NOT EXISTS(SELECT 1 FROM commerce_safety_cases h WHERE h.sku=r.sku)
 `:"SELECT i.id,'exception',NULL,?,?,? FROM commerce_supplier_invoice_evidence i WHERE i.id=? AND lower(trim(i.submitted_by))<>?";
 const r=await db.prepare("INSERT INTO commerce_supplier_invoice_reviews(invoice_id,decision,receipt_id,note,reviewed_by,reviewed_at) "+source+" ON CONFLICT(invoice_id) DO NOTHING").bind(note,email,now,id,email).run();
 if(r.meta?.changes!==1)throw Error("Independent review, full matched receipt, exact amount or current evidence missing; record an exception instead.");
 return getSupplierInvoice(db,id);
}
