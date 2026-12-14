import type {ObservationOrder,RefundObservation,ProviderMode} from "@/lib/refund-observation";
import type {RefundReview} from "@/lib/refund-review";
type Row=Omit<RefundObservation,"discrepancy">&{discrepancy:number};
const projection="id,order_number AS orderNumber,mode,paid_pence AS paidMinorUnits,confirmed_pence AS confirmedRefundMinorUnits,pending_pence AS pendingMinorUnits,successful_count AS successfulCount,pending_count AS pendingCount,failed_count AS failedCount,canceled_count AS canceledCount,observed_at AS observedAt,recorded_at AS recordedAt,local_payment_status AS localPaymentStatus,note,actor,discrepancy";
export async function loadObservationOrder(db:D1Database,number:string){
 return db.prepare("SELECT id,order_number AS orderNumber,stripe_session_id AS sessionId,currency,total,updated_at AS revision,payment_status AS paymentStatus FROM commerce_orders WHERE order_number=?").bind(number).first<ObservationOrder>();
}
export async function listRefundObservations(db:D1Database,order:ObservationOrder){
 const rows=(await db.prepare("SELECT "+projection+" FROM commerce_refund_observations WHERE order_id=? AND order_number=? ORDER BY recorded_at DESC,rowid DESC LIMIT 50").bind(order.id,order.orderNumber).all<Row>()).results??[];
 return rows.map(r=>({...r,discrepancy:r.discrepancy===1}));
}
export async function recordRefundObservation(db:D1Database,order:ObservationOrder,e:RefundReview,mode:ProviderMode,note:string,actor:string,now:string){
 const id=crypto.randomUUID(),email=actor.trim().toLowerCase();
 if(!email)throw Error("Owner required.");
 // Only store fresh server-derived evidence for the unchanged exact local order.
 // A decline in confirmed refunds is retained and flagged, never silently treated as a new clean balance.
 const r=await db.prepare(`INSERT INTO commerce_refund_observations(id,order_id,order_number,mode,paid_pence,confirmed_pence,pending_pence,successful_count,pending_count,failed_count,canceled_count,observed_at,recorded_at,local_payment_status,order_revision,discrepancy,note,actor)
 SELECT ?,o.id,o.order_number,?,o.total,?,?,?,?,?,?,?, ?,o.payment_status,o.updated_at,
 CASE WHEN ?<COALESCE((SELECT MAX(h.confirmed_pence) FROM commerce_refund_observations h WHERE h.order_id=o.id AND h.mode=?),0)
 OR (o.payment_status='refunded' AND ?<>o.total) OR (o.payment_status='paid' AND ?=o.total) THEN 1 ELSE 0 END,?,?
 FROM commerce_orders o WHERE o.id=? AND o.order_number=? AND o.stripe_session_id=? AND o.total=? AND lower(o.currency)='gbp' AND o.updated_at=? AND o.payment_status=?
 AND NOT EXISTS(SELECT 1 FROM commerce_refund_observations h WHERE h.order_id=o.id AND h.mode=? AND h.observed_at>=?)`).bind(
 id,mode,e.confirmedRefundMinorUnits,e.pendingMinorUnits,e.successfulCount,e.pendingCount,e.failedCount,e.canceledCount,e.observedAt,now,
 e.confirmedRefundMinorUnits,mode,e.confirmedRefundMinorUnits,e.confirmedRefundMinorUnits,note,email,
 order.id,order.orderNumber,order.sessionId,order.total,order.revision,order.paymentStatus,mode,e.observedAt).run();
 if(r.meta?.changes!==1)return null;
 const row=await db.prepare("SELECT "+projection+" FROM commerce_refund_observations WHERE id=?").bind(id).first<Row>();
 return row?{...row,discrepancy:row.discrepancy===1}:null;
}
