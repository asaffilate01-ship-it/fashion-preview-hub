import type {AccountOrder,AccountCursor} from "@/lib/customer-account-policy";
export const RETURN_PREFIX="account-return:";
const orderScope="lower(trim(o.customer_email))=?";
export async function customerOrders(db:D1Database,email:string,cursor:AccountCursor|null){
 // No internal IDs, delivery addresses, session IDs, or another customer's details.
 const query="SELECT o.order_number AS orderNumber,o.created_at AS createdAt,o.status,o.payment_status AS paymentStatus,o.fulfilment_status AS fulfilmentStatus,o.currency,o.total,q.status AS returnStatus FROM commerce_orders o LEFT JOIN commerce_questions q ON q.id='account-return:'||o.id AND lower(trim(q.customer_email))=lower(trim(o.customer_email)) WHERE "+orderScope+(cursor?" AND (o.created_at,o.order_number)<(?,?)":"")+" ORDER BY o.created_at DESC,o.order_number DESC LIMIT 26";
 const stmt=db.prepare(query);
 const result=await (cursor?stmt.bind(email,cursor.createdAt,cursor.orderNumber):stmt.bind(email)).all<AccountOrder>();
 const all=result.results??[],orders=all.slice(0,25),last=orders.at(-1);
 return {orders,next:all.length>25&&last?{createdAt:last.createdAt,orderNumber:last.orderNumber}:null};
}
// Deterministic per-order ID makes repeats idempotent, including competing requests.
export async function requestCustomerReturn(db:D1Database,email:string,input:{orderNumber:string;reason:string;notes:string},now:string){
 const sql="INSERT INTO commerce_questions (id,customer_name,customer_email,order_number,subject,message,status,priority,created_at,updated_at) SELECT 'account-return:'||o.id,CASE WHEN length(trim(o.customer_name))>=2 THEN substr(o.customer_name,1,100) ELSE 'Customer' END,lower(trim(o.customer_email)),o.order_number,'[ACCOUNT RETURN] '||?,?,'open','normal',?,? FROM commerce_orders o WHERE "+orderScope+" AND o.order_number=? ON CONFLICT(id) DO NOTHING";
 await db.prepare(sql).bind(input.reason,input.notes,now,now,email,input.orderNumber).run();
 const result=await db.prepare("SELECT q.status FROM commerce_orders o JOIN commerce_questions q ON q.id='account-return:'||o.id AND lower(trim(q.customer_email))=lower(trim(o.customer_email)) WHERE "+orderScope+" AND o.order_number=?").bind(email,input.orderNumber).first<{status:string}>();
 return result?{status:result.status}:null;
}
