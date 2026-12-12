// Corrective evidence does not clear a failed-lot hold.
export type Failure={id:string;version:number;supplierId:string;costingId:string;lot:string;report:string;at:string};
export type CorrectiveInput={failureId:string;failureVersion:number;containment:string;cause:string;correction:string;reinspection:string;result:"pass"|"fail"};
export type CorrectiveCase=CorrectiveInput&{id:string;submittedBy:string;submittedAt:string;decision:"accepted-evidence"|"further-action"|null;reviewedBy:string|null;reviewedAt:string|null;reviewNote:string|null};
export const correctiveFields=[["containment","Containment / segregated location"],["cause","Root cause / investigation"],["correction","Corrective action and evidence reference"],["reinspection","New reinspection report reference"]] as const;
export function validId(x:unknown):x is string{return typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);}
function required(x:unknown,max:number){if(typeof x!=="string"||x.trim().length<3||x.trim().length>max||/[\x00-\x1f]/.test(x))throw Error("Complete all corrective evidence fields.");return x.trim();}
export function correctiveInput(x:unknown):CorrectiveInput{
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid corrective record.");
 const r=x as Record<string,unknown>;
 if(!validId(r.failureId)||typeof r.failureVersion!=="number"||!Number.isSafeInteger(r.failureVersion)||r.failureVersion<1)throw Error("Choose a failed inspection revision.");
 if(r.result!=="pass"&&r.result!=="fail")throw Error("Choose the documented reinspection result.");
 return {failureId:r.failureId,failureVersion:r.failureVersion,containment:required(r.containment,500),cause:required(r.cause,1000),correction:required(r.correction,1000),reinspection:required(r.reinspection,250),result:r.result};
}
export function correctiveReview(x:unknown){
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid review.");
 const r=x as Record<string,unknown>;
 if(r.decision!=="accepted-evidence"&&r.decision!=="further-action")throw Error("Choose an evidence review decision.");
 const note=required(r.note,1000);if(note.length<15)throw Error("Record the review reason and evidence (15–1000 characters).");
 return {decision:r.decision,note} as const;
}
export function correctiveStatus(r:CorrectiveCase){
 return r.decision==="accepted-evidence"?"Evidence accepted — lot remains held":r.decision==="further-action"?"Further corrective action required — held":"Independent review pending — held";
}
