import type {Receipt} from "./warehouse-receipts";
import type {PurchaseRequest,PurchasePins} from "./purchase-authorisations";
import type {FactoryRecord} from "./factory-operations";
import type {SampleRevision} from "./manufacturing-sample-policy";
import type {FeaturedProduct} from "./featured-products";
export type ReceiptReleaseInput={receiptId:string;purchaseId:string;inspectionId:string;counts:Record<string,number>;note:string;confirmed:true};
export type ReleaseEvidence={receipt:Receipt;purchase:PurchaseRequest;current:PurchasePins;inspection:FactoryRecord;sample:SampleRevision;design:FeaturedProduct;family:string|null;failedLot:boolean};
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
export function receiptReleaseEnabled(env:Record<string,string|undefined>){
 return env.KALETHON_RECEIPT_STOCK_RELEASE_ENABLED==="true"&&env.CHECKOUT_ENABLED?.trim().toLowerCase()==="false";
}
export function parseReceiptRelease(x:unknown):ReceiptReleaseInput{
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid release request.");
 const v=x as Record<string,unknown>;
 if(Object.keys(v).sort().join(",")!=="confirmed,counts,inspectionId,note,purchaseId,receiptId"||![v.receiptId,v.purchaseId,v.inspectionId].every(s=>typeof s==="string"&&id.test(s))||v.confirmed!==true||typeof v.note!=="string"||v.note.trim().length<30||v.note.trim().length>500||/[\x00-\x1f]/.test(v.note)||!v.counts||typeof v.counts!=="object"||Array.isArray(v.counts))throw Error("Complete the release evidence and explicit confirmation.");
 const counts=Object.entries(v.counts);
 if(counts.length<1||counts.length>40||counts.some(([k,n])=>!/^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/.test(k)||typeof n!=="number"||!Number.isSafeInteger(n)||n<0||n>100000))throw Error("Every size needs a whole physical count.");
 return {receiptId:String(v.receiptId),purchaseId:String(v.purchaseId),inspectionId:String(v.inspectionId),counts:Object.fromEntries(counts),note:v.note.trim(),confirmed:true};
}
export function validateReceiptRelease(input:ReceiptReleaseInput,e:ReleaseEvidence,actor:string){
 const {receipt:r,purchase:p,current:c,inspection:i,sample:s,design:d}=e;
 const email=actor.trim().toLowerCase();
 if(!email||!r.reviewedBy||!p.reviewedBy||same(email,r.receivedBy)||same(email,p.requestedBy)||same(r.receivedBy,r.reviewedBy)||same(p.requestedBy,p.reviewedBy))throw Error("Independent receiver, purchaser and reviewer evidence required.");
 if(input.receiptId!==r.id||input.purchaseId!==p.id||input.inspectionId!==i.id||p.decision!=="approved"||JSON.stringify(p.pins)!==JSON.stringify(c))throw Error("Current approved purchase evidence required.");
 if(r.supplierId!==c.supplierId||r.details.costingId!==c.costingId||r.costingVersion!==c.costingVersion||r.sampleId!==c.sampleId||r.sampleVersion!==c.sampleVersion||r.model!==d.sku||c.model!==d.sku||s.id!==c.sampleId||s.version!==c.sampleVersion||!e.family||s.details.family!==e.family||!same(c.colourway,d.colour))throw Error("Receipt, sample and exact catalogue SKU must match.");
 if(r.planned!==c.quantity||r.details.quantity!==c.quantity||r.counted!==c.quantity||r.damaged!==0||r.totalReported!==c.quantity)throw Error("Only one complete independently counted, undamaged delivery is eligible.");
 if(e.failedLot||i.kind!=="inspection"||i.status!=="reviewed"||i.details.decision!=="pass"||i.details.costingId!==c.costingId||i.details._costingVersion!==String(c.costingVersion)||i.details._supplierId!==c.supplierId||!same(i.details.lot,r.details.lot)||i.details.received!==String(c.quantity)||i.details.critical!=="0"||!/^[1-9][0-9]*$/.test(i.details.examined)||Number(i.details.examined)>c.quantity||!i.details.report)throw Error("Current matching passed inspection and no failed lot required.");
 const sizes=d.sizes;
 const expected=new Map(p.input.breakdown.map(v=>[v.label,v.quantity]));
 if(expected.size!==p.input.breakdown.length||[...expected].some(([k,v])=>!sizes.includes(k)||!Number.isSafeInteger(v)||v<1)||Object.keys(input.counts).length!==sizes.length||sizes.some(k=>!Object.hasOwn(input.counts,k)||input.counts[k]!== (expected.get(k)??0))||sizes.reduce((n,k)=>n+input.counts[k],0)!==c.quantity)throw Error("Physical size counts must exactly match the approved purchase breakdown.");
 return true;
}
