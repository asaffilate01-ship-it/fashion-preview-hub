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
export type ProAccountRow={reference:string;department:string;category:string;product:string;quantity:number;createdAt:string;enquiry:string;quotation:string;artwork:string;commercial:string;production:string};
export function assertProAccountRequest(email:string|null,requestId:unknown,quote:ProQuoteRequest){
 if(!email||email!==quote.customerEmail||!proAccountId(requestId))throw Error("Use your verified account email.");
 return {email,requestId};
}
export function safeProAccountStatus(row:{enquiry:string;quoteStatus:string|null;validUntil:string|null;expiresAt:string|null;proofStatus:string|null;handoverStatus?:string|null;handoverCurrent?:number;handoverChecks?:number;planStatus?:string|null;planCurrent?:number;planChecks?:number;planTarget?:string|null},now:string){
 const enquiry=["open","waiting","closed"].includes(row.enquiry)?row.enquiry:"unavailable";
 const quotation=!row.quoteStatus||!["issued","accepted","changes_requested"].includes(row.quoteStatus)?"not-issued":!row.validUntil||row.validUntil<now.slice(0,10)?"expired":row.quoteStatus==="accepted"?"accepted":row.quoteStatus==="changes_requested"?"changes-requested":!row.expiresAt||row.expiresAt<=now?"expired":"awaiting-review";
 const artwork=row.proofStatus==="awaiting_customer"?"issued":row.proofStatus==="customer_approved"?"approved":row.proofStatus==="revision_requested"?"revision-requested":"not-issued";
 // Historical internal milestones never imply a paid order, confirmed manufacture or delivery date.
 const commercial=row.handoverStatus==="cancelled"?"cancelled":row.handoverStatus==="on_hold"?"on-hold":row.handoverStatus==="draft"||row.handoverStatus==="ready_for_invoice_review"?(row.handoverCurrent!==1||quotation!=="accepted"?"requires-review":row.handoverStatus==="ready_for_invoice_review"&&row.handoverChecks===1?"invoice-preparation-review":"under-review"):"not-started";
 const plan=row.planStatus;
 const production=plan==="cancelled"?"cancelled":plan==="on_hold"?"on-hold":!plan||!["draft","supplier_review","preproduction","ready_for_release"].includes(plan)?"not-started":row.planCurrent!==1||artwork!=="approved"?"requires-review":plan==="ready_for_release"?(row.planChecks===1&&row.planTarget&&row.planTarget>=now.slice(0,10)?"release-planning-review":"requires-review"):plan==="supplier_review"?"supplier-planning":plan==="preproduction"?"preproduction-planning":"planning";
 return {enquiry,quotation,artwork,commercial,production};
}
