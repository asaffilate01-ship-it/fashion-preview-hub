import type {FactoryRecord} from "./factory-operations";
import type {SampleRevision} from "./manufacturing-sample-policy";
export type PurchaseInput={costingId:string;costingVersion:number;deliveryBy:string;destinationRef:string;termsRef:string;qualityRef:string;breakdown:{label:string;quantity:number}[]};
export type PurchasePins={costingId:string;costingVersion:number;supplierId:string;supplierVersion:number;sampleId:string;sampleVersion:number;model:string;colourway:string;quantity:number;totalPence:number;validUntil:string};
export type PurchaseRequest={id:string;input:PurchaseInput;pins:PurchasePins;requestedBy:string;requestedAt:string;decision:"approved"|"rejected"|null;reviewedBy:string|null;reviewedAt:string|null;reviewNote:string|null};
function text(x:unknown,max:number,min=1){if(typeof x!=="string"||x.trim().length<min||x.trim().length>max||/[\x00-\x1f]/.test(x))throw Error("Complete required references and notes.");return x.trim();}
export function purchaseInput(value:unknown,now:string):PurchaseInput{
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Invalid purchase request.");
 const x=value as Record<string,unknown>,costingId=text(x.costingId,36),deliveryBy=text(x.deliveryBy,10);
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(costingId)||!Number.isSafeInteger(x.costingVersion)||Number(x.costingVersion)<1)throw Error("Select the current reviewed costing.");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(deliveryBy)||!Number.isFinite(Date.parse(deliveryBy))||new Date(deliveryBy).toISOString().slice(0,10)!==deliveryBy||deliveryBy<now.slice(0,10))throw Error("Enter a valid delivery date.");
 if(!Array.isArray(x.breakdown)||!x.breakdown.length||x.breakdown.length>40)throw Error("Enter a variant quantity breakdown.");
 const labels=new Set<string>();
 const breakdown=x.breakdown.map(line=>{
  if(!line||typeof line!=="object"||Array.isArray(line))throw Error("Invalid variant line.");
  const l=line as Record<string,unknown>,label=text(l.label,40);
  if(!/^[A-Za-z0-9][A-Za-z0-9 ._/-]*$/.test(label)||labels.has(label.toLowerCase())||typeof l.quantity!=="number"||!Number.isSafeInteger(l.quantity)||l.quantity<1||l.quantity>100000)throw Error("Enter distinct variants and positive whole quantities.");
  labels.add(label.toLowerCase());return {label,quantity:l.quantity};
 });
 if(breakdown.reduce((n,l)=>n+l.quantity,0)>100000)throw Error("Quantity exceeds the permitted limit.");
 return {costingId,costingVersion:Number(x.costingVersion),deliveryBy,destinationRef:text(x.destinationRef,180),termsRef:text(x.termsRef,180),qualityRef:text(x.qualityRef,180),breakdown};
}
export function validatePurchaseQuantity(input:PurchaseInput,pins:PurchasePins){
 if(input.costingId!==pins.costingId||input.costingVersion!==pins.costingVersion||input.breakdown.reduce((n,l)=>n+l.quantity,0)!==pins.quantity)throw Error("Variant quantities must equal the current reviewed costing quantity.");
}
export function purchaseReview(value:unknown){
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Invalid review.");
 const x=value as Record<string,unknown>;
 if(x.decision!=="approved"&&x.decision!=="rejected")throw Error("Choose approve or reject.");
 return {decision:x.decision as "approved"|"rejected",note:text(x.note,500,15)};
}
export function purchasePins(cost:FactoryRecord,supplier:FactoryRecord,sample:SampleRevision,now:string):PurchasePins{
 const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v&&v>=now.slice(0,10);
 const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
 if(cost.kind!=="costing"||cost.status!=="reviewed"||!date(cost.details.validUntil)||supplier.kind!=="supplier"||supplier.status!=="reviewed"||!date(supplier.details.validUntil)||sample.status!=="sample-approved"||cost.details.supplierId!==supplier.id||cost.details.sampleId!==sample.id||cost.details._supplierVersion!==String(supplier.version)||cost.details._sampleVersion!==String(sample.version)||!same(sample.details.supplier,supplier.details.legalName)||!same(sample.details.factory,supplier.details.factory)||!sample.details.model||!sample.details.colourway)throw Error("Current reviewed costing, qualified supplier and exact approved sample revisions are required.");
 const integer=(v:string,max:number,min=0)=>{if(!/^(0|[1-9]\d*)$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)<min||Number(v)>max)throw Error("Invalid reviewed costing amounts.");return Number(v);};
 const quantity=integer(cost.details.quantity,100000,1);
 const totalPence=quantity*integer(cost.details.unitPence,10000000,1)+integer(cost.details.toolingPence,100000000)+integer(cost.details.freightPence,100000000)+integer(cost.details.otherPence,100000000);
 if(!Number.isSafeInteger(totalPence))throw Error("Invalid reviewed costing amounts.");
 return {costingId:cost.id,costingVersion:cost.version,supplierId:supplier.id,supplierVersion:supplier.version,sampleId:sample.id,sampleVersion:sample.version,model:sample.details.model,colourway:sample.details.colourway,quantity,totalPence,validUntil:cost.details.validUntil<supplier.details.validUntil?cost.details.validUntil:supplier.details.validUntil};
}
