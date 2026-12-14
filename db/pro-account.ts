import type {ProQuoteRequest} from "@/lib/pro-quote";
import type {ProAccountCursor,ProAccountRow} from "@/lib/pro-account-policy";
import {safeProAccountStatus} from "@/lib/pro-account-policy";
type Inbox={customerName:string;customerEmail:string;subject:string;message:string};
type Existing={id:string;fingerprint:string};
async function digest(v:unknown){const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(v)));return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");}
export async function submitTrackedQuote(db:D1Database,email:string,requestId:string,quote:ProQuoteRequest,inbox:Inbox,now:string){
 if(email!==quote.customerEmail||email!==inbox.customerEmail)throw Error("Account identity mismatch.");
 const fingerprint=await digest({quote,inbox});
 const existing=()=>db.prepare("SELECT l.id,l.fingerprint FROM commerce_pro_account_links l JOIN commerce_questions q ON q.id=l.question_id AND lower(trim(q.customer_email))=l.owner_email WHERE l.owner_email=? AND l.request_id=?").bind(email,requestId).first<Existing>();
 const prior=await existing();if(prior)return prior.fingerprint===fingerprint?{kind:"duplicate" as const,reference:prior.id}:{kind:"conflict" as const};
 const id=crypto.randomUUID(),questionId=crypto.randomUUID(),cutoff=new Date(Date.parse(now)-600000).toISOString();
 try{
 const [question,link]=await db.batch([
 db.prepare("INSERT INTO commerce_questions(id,customer_name,customer_email,order_number,subject,message,status,priority,created_at,updated_at) SELECT ?,?,?,NULL,?,?,'open','normal',?,? WHERE (SELECT COUNT(*) FROM commerce_questions WHERE lower(trim(customer_email))=? AND julianday(created_at)>=julianday(?))<3").bind(questionId,inbox.customerName,email,inbox.subject,inbox.message,now,now,email,cutoff),
 db.prepare("INSERT INTO commerce_pro_account_links(id,question_id,owner_email,request_id,fingerprint,department,category,product,quantity,created_at) SELECT ?,id,?,?,?,?,?,?,?,? FROM commerce_questions WHERE id=? AND lower(trim(customer_email))=?").bind(id,email,requestId,fingerprint,quote.department,quote.category,quote.product,quote.quantity,now,questionId,email)
 ]);
 if(question.meta?.changes===1&&link.meta?.changes===1)return {kind:"created" as const,reference:id};
 if(question.meta?.changes===0&&link.meta?.changes===0){const won=await existing();return won?(won.fingerprint===fingerprint?{kind:"duplicate" as const,reference:won.id}:{kind:"conflict" as const}):{kind:"limited" as const};}
 throw Error("Account link unavailable.");
 }catch(e){const won=await existing();if(won)return won.fingerprint===fingerprint?{kind:"duplicate" as const,reference:won.id}:{kind:"conflict" as const};throw e;}
}
type Row={id:string;department:string;category:string;product:string;quantity:number;createdAt:string;enquiry:string;quoteStatus:string|null;validUntil:string|null;expiresAt:string|null;proofStatus:string|null;handoverStatus:string|null;handoverCurrent:number;handoverChecks:number;planStatus:string|null;planCurrent:number;planChecks:number;planTarget:string|null};
export async function listTrackedQuotes(db:D1Database,email:string,cursor:ProAccountCursor|null,now:string){
 const s=db.prepare(`SELECT l.id,l.department,l.category,l.product,l.quantity,l.created_at AS createdAt,q.status AS enquiry,
 (SELECT r.status FROM commerce_trade_prices p JOIN commerce_trade_price_reviews r ON r.price_id=p.id WHERE p.quote_question_id=q.id AND p.status='review_ready' AND p.revision=(SELECT MAX(n.revision) FROM commerce_trade_prices n WHERE n.quote_question_id=q.id)) AS quoteStatus,
 (SELECT p.valid_until FROM commerce_trade_prices p WHERE p.quote_question_id=q.id ORDER BY p.revision DESC LIMIT 1) AS validUntil,
 (SELECT r.token_expires_at FROM commerce_trade_prices p JOIN commerce_trade_price_reviews r ON r.price_id=p.id WHERE p.quote_question_id=q.id ORDER BY p.revision DESC LIMIT 1) AS expiresAt,
 (SELECT p.status FROM commerce_pro_proofs p WHERE p.quote_question_id=q.id ORDER BY p.version DESC LIMIT 1) AS proofStatus,
 h.status AS handoverStatus,
 CASE WHEN h.id IS NOT NULL AND lower(trim(h.buyer_email))=l.owner_email AND EXISTS(SELECT 1 FROM commerce_trade_prices p JOIN commerce_trade_price_reviews r ON r.price_id=p.id WHERE p.id=h.source_price_id AND r.id=h.source_review_id AND p.quote_question_id=q.id AND p.status='review_ready' AND r.status='accepted' AND p.revision=(SELECT MAX(n.revision) FROM commerce_trade_prices n WHERE n.quote_question_id=q.id)) THEN 1 ELSE 0 END AS handoverCurrent,
 CASE WHEN h.buyer_details_reviewed=1 AND h.vat_treatment_reviewed=1 AND h.payment_terms_reviewed=1 AND h.specification_reviewed=1 AND (l.department<>'team-pro' OR EXISTS(SELECT 1 FROM commerce_pro_proofs pf WHERE pf.quote_question_id=q.id AND pf.status='customer_approved' AND pf.version=(SELECT MAX(n.version) FROM commerce_pro_proofs n WHERE n.quote_question_id=q.id))) THEN 1 ELSE 0 END AS handoverChecks,
 pp.status AS planStatus,
 CASE WHEN EXISTS(SELECT 1 FROM commerce_pro_proofs pf WHERE pf.id=pp.proof_id AND pf.quote_question_id=q.id AND pf.status='customer_approved' AND (pp.status<>'ready_for_release' OR length(trim(pf.artwork_path))>0) AND pf.version=(SELECT MAX(n.version) FROM commerce_pro_proofs n WHERE n.quote_question_id=q.id)) THEN 1 ELSE 0 END AS planCurrent,
 CASE WHEN pp.supplier_confirmed=1 AND pp.technical_checked=1 AND pp.commercial_checked=1 AND pp.quality_checked=1 THEN 1 ELSE 0 END AS planChecks,
 pp.target_date AS planTarget
 FROM commerce_pro_account_links l JOIN commerce_questions q ON q.id=l.question_id AND lower(trim(q.customer_email))=l.owner_email
 LEFT JOIN commerce_trade_handovers h ON h.quote_question_id=q.id AND lower(trim(h.buyer_email))=l.owner_email
 LEFT JOIN commerce_production_plans pp ON pp.quote_question_id=q.id
 WHERE l.owner_email=? AND substr(q.subject,1,11)='[PRO QUOTE]'`+(cursor?" AND (l.created_at,l.id)<(?,?)":"")+" ORDER BY l.created_at DESC,l.id DESC LIMIT 26");
 const result=await (cursor?s.bind(email,cursor.before,cursor.id):s.bind(email)).all<Row>();
 const rows=result.results??[],page=rows.slice(0,25),last=page.at(-1);
 const requests:ProAccountRow[]=page.map(r=>({reference:r.id,department:r.department,category:r.category,product:r.product,quantity:r.quantity,createdAt:r.createdAt,...safeProAccountStatus(r,now)}));
 return {requests,next:rows.length>25&&last?{before:last.createdAt,id:last.id}:null};
}
