import type {MemberCommand,MemberSnapshot,PointOrder,PointEvidence} from "@/lib/membership-policy";
type MemberRow={revision:number;active:number;joined_at:string|null;changed_at:string};
export async function readMembership(db:D1Database,email:string):Promise<MemberSnapshot>{
 const [member,ledger,total]=await Promise.all([
 db.prepare("SELECT revision,active,joined_at,changed_at FROM commerce_memberships WHERE customer_email=?").bind(email).first<MemberRow>(),
 db.prepare("SELECT order_number AS orderNumber,kind,points,created_at AS createdAt FROM commerce_trial_points WHERE customer_email=? ORDER BY created_at DESC,id DESC LIMIT 25").bind(email).all<MemberSnapshot["entries"][number]>(),
 db.prepare("SELECT COALESCE(SUM(points),0) AS balance FROM commerce_trial_points WHERE customer_email=?").bind(email).first<{balance:number}>()
 ]);
 if(!Number.isSafeInteger(total?.balance)||Number(total?.balance)<0)throw Error("Ledger requires reconciliation.");
 return {membership:{revision:member?.revision??0,active:member?.active===1,joinedAt:member?.joined_at??null,changedAt:member?.changed_at??null},balance:total!.balance,entries:ledger.results??[]};
}
export async function changeMembership(db:D1Database,email:string,cmd:MemberCommand,now:string){
 const result=cmd.active?(cmd.revision===0?
 await db.prepare("INSERT INTO commerce_memberships VALUES(?,1,1,?,?,?) ON CONFLICT(customer_email) DO NOTHING").bind(email,cmd.version,now,now).run():
 await db.prepare("UPDATE commerce_memberships SET revision=revision+1,active=1,terms_version=?,joined_at=?,changed_at=? WHERE customer_email=? AND revision=? AND active=0").bind(cmd.version,now,now,email,cmd.revision).run()):
 await db.prepare("INSERT INTO commerce_memberships VALUES(?,1,0,?,NULL,?) ON CONFLICT(customer_email) DO UPDATE SET revision=revision+1,active=0,terms_version=excluded.terms_version,joined_at=NULL,changed_at=excluded.changed_at WHERE active=1").bind(email,cmd.version,now).run();
 // Repeat withdrawal when already inactive is harmless; no duplicate event.
 return result.meta?.changes===1||!cmd.active;
}
export async function loadPointOrder(db:D1Database,orderNumber:string){
 return db.prepare("SELECT id,order_number AS orderNumber,stripe_session_id AS sessionId,currency,total,lower(trim(customer_email)) AS email,created_at AS createdAt,updated_at AS updatedAt,status,payment_status AS paymentStatus,fulfilment_status AS fulfilmentStatus FROM commerce_orders WHERE order_number=?").bind(orderNumber).first<PointOrder>();
}
export async function creditTrialPoints(db:D1Database,o:PointOrder,e:PointEvidence,rate:number,points:number,note:string,actor:string,now:string){
 // Exact current membership, order revision and test payment. No supplied recipient or amount.
 const saved=await db.prepare(`INSERT INTO commerce_trial_points(id,order_id,order_number,customer_email,kind,points,rate,paid_pence,refund_pence,membership_revision,evidence_at,note,actor,created_at)
 SELECT ?,o.id,o.order_number,m.customer_email,'credit',?,?,o.total,0,m.revision,?,?,?,? FROM commerce_orders o JOIN commerce_memberships m ON m.customer_email=lower(trim(o.customer_email))
 WHERE o.id=? AND o.order_number=? AND o.stripe_session_id=? AND lower(trim(o.customer_email))=? AND o.updated_at=? AND o.total=? AND lower(o.currency)='gbp'
 AND o.status='completed' AND o.payment_status='paid' AND o.fulfilment_status='delivered' AND o.stripe_session_id LIKE 'cs_test_%'
 AND m.active=1 AND m.terms_version='member-trial-v1' AND julianday(o.created_at)>=julianday(m.joined_at)
 AND NOT EXISTS(SELECT 1 FROM commerce_questions q WHERE q.id='account-return:'||o.id OR (q.order_number=o.order_number AND q.status<>'closed'))
 ON CONFLICT(order_id,kind) DO NOTHING`).bind(crypto.randomUUID(),points,rate,e.observedAt,note,actor,now,o.id,o.orderNumber,o.sessionId,o.email,o.updatedAt,o.total).run();
 return saved.meta?.changes===1;
}
export async function reverseTrialPoints(db:D1Database,o:PointOrder,e:PointEvidence,note:string,actor:string,now:string){
 // Full void on any confirmed refund during trial; original recipient and rate preserved.
 if(e.confirmedRefundMinorUnits<=0)return false;
 const saved=await db.prepare(`INSERT INTO commerce_trial_points(id,order_id,order_number,customer_email,kind,points,rate,paid_pence,refund_pence,membership_revision,evidence_at,note,actor,created_at)
 SELECT ?,c.order_id,c.order_number,c.customer_email,'reverse',-c.points,c.rate,c.paid_pence,?,c.membership_revision,?,?,?,?
 FROM commerce_trial_points c JOIN commerce_orders o ON o.id=c.order_id
 WHERE c.order_id=? AND c.kind='credit' AND c.order_number=? AND o.stripe_session_id=? AND o.total=c.paid_pence AND o.total=? AND o.updated_at=? AND o.stripe_session_id LIKE 'cs_test_%'
 ON CONFLICT(order_id,kind) DO NOTHING`).bind(crypto.randomUUID(),e.confirmedRefundMinorUnits,e.observedAt,note,actor,now,o.id,o.orderNumber,o.sessionId,o.total,o.updatedAt).run();
 return saved.meta?.changes===1;
}
