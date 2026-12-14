export type SupplierInvoice={id:string;orderId:string;orderReference:string;supplierId:string;invoiceReference:string;invoiceDate:string;statedPence:number;approvedPence:number;quantity:number;basisReference:string;note:string;submittedBy:string;submittedAt:string;decision:"matched"|"exception"|null;reviewNote:string|null;reviewedBy:string|null;reviewedAt:string|null;receiptId:string|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const invoiceId=(x:unknown):x is string=>typeof x==="string"&&uuid.test(x);
function record(x:unknown){if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid invoice evidence.");return x as Record<string,unknown>;}
function text(x:unknown,min:number,max:number){if(typeof x!=="string"||x.trim().length<min||x.trim().length>max||/[\x00-\x1f\x7f]/.test(x))throw Error("Complete evidence references.");return x.trim();}
export const supplierInvoiceEnabled=(env:Record<string,string|undefined>)=>env.KALETHON_SUPPLIER_INVOICE_EVIDENCE_ENABLED==="true";
export function parseInvoice(x:unknown,today:string){
 const v=record(x);
 if(Object.keys(v).sort().join(",")!=="basisReference,confirmed,invoiceDate,invoiceReference,note,orderId,statedPence"||!invoiceId(v.orderId)||v.confirmed!==true||!Number.isSafeInteger(v.statedPence)||Number(v.statedPence)<1||Number(v.statedPence)>1000000000||typeof v.invoiceDate!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v.invoiceDate)||!Number.isFinite(Date.parse(v.invoiceDate))||new Date(v.invoiceDate).toISOString().slice(0,10)!==v.invoiceDate||v.invoiceDate>today)throw Error("Confirm a valid full GBP invoice evidence record.");
 const invoiceReference=text(v.invoiceReference,1,80);
 if(!/^[A-Za-z0-9][A-Za-z0-9 ._/-]*$/.test(invoiceReference))throw Error("Use the actual invoice reference.");
 return {orderId:v.orderId,invoiceReference,invoiceDate:v.invoiceDate,statedPence:Number(v.statedPence),basisReference:text(v.basisReference,3,180),note:text(v.note,20,500)};
}
export type InvoiceInput=ReturnType<typeof parseInvoice>;
export function parseInvoiceReview(x:unknown){
 const v=record(x);
 if(Object.keys(v).sort().join(",")!=="confirmed,decision,id,note"||!invoiceId(v.id)||v.confirmed!==true||(v.decision!=="matched"&&v.decision!=="exception"))throw Error("Confirm independent invoice review.");
 return {id:v.id,decision:v.decision as "matched"|"exception",note:text(v.note,20,500)};
}
