import type {ProQuoteRequest} from "./pro-quote";
export function proAccountEnabled(env:Record<string,string|undefined>){
 return env.KALETHON_CUSTOMER_ACCOUNTS_ENABLED==="true"&&env.KALETHON_CUSTOMER_GATEWAY_VERIFIED==="true"&&(env.ADMIN_IDENTITY_PROVIDER||"sites")==="sites"&&env.KALETHON_PRO_ACCOUNT_ENABLED==="true";
}
export const proAccountId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export type ProAccountCursor={before:string;id:string};
export function proAccountCursor(p:URLSearchParams):ProAccountCursor|null{
 if([...p.keys()].some(k=>!["before","id"].includes(k)||p.getAll(k).length!==1))throw Error("Invalid cursor.");
 const before=p.get("before"),id=p.get("id");if(before===null&&id===null)return null;
 if(!proAccountId(id)||!before||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(before)||!Number.isFinite(Date.parse(before))||new Date(before).toISOString()!==before)throw Error("Invalid cursor.");
 return {before,id};
}
export type ProAccountRow={reference:string;department:string;category:string;product:string;quantity:number;createdAt:string;enquiry:string;quotation:string;artwork:string};
export function assertProAccountRequest(email:string|null,requestId:unknown,quote:ProQuoteRequest){
 if(!email||email!==quote.customerEmail||!proAccountId(requestId))throw Error("Use your verified account email.");
 return {email,requestId};
}
export function safeProAccountStatus(row:{enquiry:string;quoteStatus:string|null;validUntil:string|null;expiresAt:string|null;proofStatus:string|null},now:string){
 const enquiry=["open","waiting","closed"].includes(row.enquiry)?row.enquiry:"unavailable";
 const quotation=!row.quoteStatus||!["issued","accepted","changes_requested"].includes(row.quoteStatus)?"not-issued":!row.validUntil||row.validUntil<now.slice(0,10)?"expired":row.quoteStatus==="accepted"?"accepted":row.quoteStatus==="changes_requested"?"changes-requested":!row.expiresAt||row.expiresAt<=now?"expired":"awaiting-review";
 const artwork=row.proofStatus==="awaiting_customer"?"issued":row.proofStatus==="customer_approved"?"approved":row.proofStatus==="revision_requested"?"revision-requested":"not-issued";
 return {enquiry,quotation,artwork};
}
