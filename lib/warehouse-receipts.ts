// Physical receiving evidence, not saleable stock. Never posts commerce inventory.
export type ReceiptInput={costingId:string;deliveryRef:string;lineRef:string;lot:string;location:string;quantity:number;reportRef:string};
export type Receipt={id:string;supplierId:string;costingVersion:number;sampleId:string;sampleVersion:number;model:string;planned:number;details:ReceiptInput;receivedBy:string;receivedAt:string;reviewedBy:string|null;reviewedAt:string|null;counted:number|null;damaged:number|null;reviewNote:string|null;totalReported:number};
export type CountReview={counted:number;damaged:number;note:string};
function clean(value:unknown,max:number){
 if(typeof value!=="string"||!value.trim()||value.trim().length>max||/[\x00-\x1f]/.test(value))throw Error("Complete all required receipt fields.");
 return value.trim();
}
function count(value:unknown,min:number,max:number){
 if(typeof value!=="number"||!Number.isSafeInteger(value)||value<min||value>max)throw Error("Enter whole unit counts within the permitted range.");
 return value;
}
export function receiptInput(input:unknown):ReceiptInput{
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Invalid receipt.");
 const x=input as Record<string,unknown>,costingId=clean(x.costingId,36);
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(costingId))throw Error("Choose a reviewed costing.");
 return {costingId,deliveryRef:clean(x.deliveryRef,100),lineRef:clean(x.lineRef,80),lot:clean(x.lot,100),location:clean(x.location,100),quantity:count(x.quantity,1,100000),reportRef:clean(x.reportRef,250)};
}
export function countReview(input:unknown):CountReview{
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Invalid count review.");
 const x=input as Record<string,unknown>,counted=count(x.counted,0,100000),damaged=count(x.damaged,0,counted);
 const note=clean(x.note,500);
 if(note.length<15)throw Error("Record the count verification and supporting reference (15–500 characters).");
 return {counted,damaged,note};
}
export function receiptState(r:Receipt){
 if(r.reviewedBy===null)return "Count review pending · held";
 if(r.sampleVersion===0||r.counted!==r.details.quantity||Number(r.damaged)>0||r.totalReported>r.planned)return "Discrepancy recorded · held";
 return "Count confirmed · held";
}
