import type {SafetyCase,SafetyInput,SafetyOrder} from "@/lib/safety-hold";
const select="SELECT c.id,c.sku,c.lot_reference AS lotReference,c.reason,c.reference,c.actor,c.opened_at AS openedAt,(SELECT COUNT(*) FROM commerce_order_changes h WHERE h.field='safety' AND substr(h.id,1,length(c.id)+8)='safety:'||c.id||':') AS affectedOrders FROM commerce_safety_cases c";
export async function listSafetyCases(db:D1Database){
 return (await db.prepare(select+" ORDER BY c.opened_at DESC,c.id DESC LIMIT 100").all<SafetyCase>()).results??[];
}
export async function getSafetyCase(db:D1Database,id:string){
 return db.prepare(select+" WHERE c.id=?").bind(id).first<SafetyCase>();
}
export async function safetyCaseOrders(db:D1Database,id:string,after:string|null){
 // Opaque order number cursor; no contact, addresses, item details or internal order IDs.
 return (await db.prepare("SELECT o.order_number AS orderNumber,o.status,o.payment_status AS paymentStatus,o.fulfilment_status AS fulfilmentStatus,o.created_at AS createdAt FROM commerce_orders o JOIN commerce_order_changes h ON h.order_id=o.id AND h.field='safety' WHERE substr(h.id,1,length(?)+8)='safety:'||?||':' AND o.order_number>? ORDER BY o.order_number LIMIT 101").bind(id,id,after??"").all<SafetyOrder>()).results??[];
}
export async function openSafetyCase(db:D1Database,input:SafetyInput,actor:string,now:string){
 const id=crypto.randomUUID(),email=actor.trim().toLowerCase();
 if(!email)throw Error("Owner required.");
 // The migration's AFTER INSERT trigger atomically withdraws product and holds all matching existing orders.
 const r=await db.prepare("INSERT INTO commerce_safety_cases(id,sku,lot_reference,reason,reference,actor,opened_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM commerce_products WHERE sku=?) ON CONFLICT(sku) DO NOTHING").bind(id,input.sku,input.lotReference,input.reason,input.reference,email,now,input.sku).run();
 if(r.meta?.changes!==1)throw Error("SKU missing or already withdrawn. Review existing safety case.");
 return getSafetyCase(db,id);
}
