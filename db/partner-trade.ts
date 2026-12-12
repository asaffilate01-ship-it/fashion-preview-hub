import type {TradeRequest,TradeRow,TradeDecision} from "@/lib/partner-trade";
type Row={id:string;partner_id:string;division:string;request_json:string;received_at:string;decision:TradeDecision|null;reviewed_at:string|null;reviewed_by:string|null;note:string|null};
const select="SELECT p.id,p.partner_id,p.division,p.request_json,p.received_at,r.decision,r.reviewed_at,r.reviewed_by,r.note FROM commerce_partner_trade_requests p LEFT JOIN commerce_partner_trade_reviews r ON r.request_id=p.id";
const toRow=(r:Row):TradeRow=>({id:r.id,partnerId:r.partner_id,division:r.division,request:JSON.parse(r.request_json),receivedAt:r.received_at,status:r.decision??"received",reviewedAt:r.reviewed_at,reviewedBy:r.reviewed_by,reviewNote:r.note});
export async function findPartnerTrade(db:D1Database,partner:string,externalId:string){
 const row=await db.prepare(select+" WHERE p.partner_id=? AND p.external_id=?").bind(partner,externalId).first<Row>();
 return row?toRow(row):null;
}
export async function listPartnerTrade(db:D1Database){
 return ((await db.prepare(select+" ORDER BY p.received_at DESC,p.id DESC LIMIT 100").all<Row>()).results??[]).map(toRow);
}
export async function receivePartnerTrade(db:D1Database,partner:string,division:string,request:TradeRequest,limit:number,now:string){
 const payload=JSON.stringify(request),id=crypto.randomUUID(),day=now.slice(0,10);
 const inserted=await db.prepare("INSERT INTO commerce_partner_trade_requests(id,partner_id,external_id,division,request_json,received_at,utc_day) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM commerce_partner_trade_requests WHERE partner_id=? AND utc_day=?)<? ON CONFLICT(partner_id,external_id) DO NOTHING").bind(id,partner,request.externalId,division,payload,now,day,partner,day,limit).run();
 const current=await findPartnerTrade(db,partner,request.externalId);
 if(!current)return {kind:"limited" as const};
 if(current.division!==division||JSON.stringify(current.request)!==payload)return {kind:"conflict" as const};
 return {kind:inserted.meta?.changes===1?"created" as const:"duplicate" as const,row:current};
}
export async function reviewPartnerTrade(db:D1Database,id:string,decision:TradeDecision,note:string,actor:string,now:string){
 const result=await db.prepare("INSERT INTO commerce_partner_trade_reviews(request_id,decision,note,reviewed_by,reviewed_at) SELECT id,?,?,?,? FROM commerce_partner_trade_requests WHERE id=? AND NOT EXISTS(SELECT 1 FROM commerce_partner_trade_reviews WHERE request_id=?) ON CONFLICT(request_id) DO NOTHING").bind(decision,note,actor.trim().toLowerCase(),now,id,id).run();
 return result.meta?.changes===1;
}
