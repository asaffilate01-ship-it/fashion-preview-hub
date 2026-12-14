import type {RefundOrder,RefundReview} from "./refund-review";
export type ProviderMode="test"|"live";
export type ObservationOrder=RefundOrder&{id:string;revision:string;paymentStatus:string};
export type RefundObservation={id:string;orderNumber:string;mode:ProviderMode;paidMinorUnits:number;confirmedRefundMinorUnits:number;pendingMinorUnits:number;successfulCount:number;pendingCount:number;failedCount:number;canceledCount:number;observedAt:string;recordedAt:string;localPaymentStatus:string;note:string;actor:string;discrepancy:boolean};
export const observationOrderNumber=(x:unknown):x is string=>typeof x==="string"&&/^KAL-[0-9]{8,12}$/.test(x);
export function observationEnabled(env:Record<string,string|undefined>){return env.KALETHON_REFUND_OBSERVATIONS_ENABLED==="true";}
export function parseObservationRequest(x:unknown){
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid observation request.");
 const v=x as Record<string,unknown>;
 if(Object.keys(v).sort().join(",")!=="confirmed,note,orderNumber"||v.confirmed!==true||!observationOrderNumber(v.orderNumber)||typeof v.note!=="string"||v.note.trim().length<20||v.note.trim().length>500||/[\x00-\x1f]/.test(v.note))throw Error("Confirm the review reference.");
 return {orderNumber:v.orderNumber,note:v.note.trim()};
}
export function validateObservation(order:ObservationOrder,e:RefundReview,mode:ProviderMode,now:string){
 const at=Date.parse(now),observed=Date.parse(e.observedAt),counts=[e.successfulCount,e.pendingCount,e.failedCount,e.canceledCount];
 if((mode!=="test"&&mode!=="live")||!new RegExp("^cs_"+mode+"_[A-Za-z0-9]{1,200}$").test(order.sessionId)||order.currency.toLowerCase()!=="gbp"||e.currency!=="gbp"||e.orderNumber!==order.orderNumber||!Number.isSafeInteger(order.total)||order.total<1||e.paidMinorUnits!==order.total||![e.confirmedRefundMinorUnits,e.pendingMinorUnits].every(v=>Number.isSafeInteger(v)&&v>=0)||e.confirmedRefundMinorUnits+e.pendingMinorUnits>order.total||counts.some(v=>!Number.isSafeInteger(v)||v<0)||counts.reduce((a,b)=>a+b,0)>500||(e.successfulCount===0)!==(e.confirmedRefundMinorUnits===0)||(e.pendingCount===0)!==(e.pendingMinorUnits===0)||!Number.isFinite(at)||!Number.isFinite(observed)||observed>at||at-observed>60000)throw Error("Current matched provider evidence required.");
 return true;
}
