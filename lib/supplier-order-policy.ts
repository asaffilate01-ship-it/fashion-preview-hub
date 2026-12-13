import type {PurchaseInput,PurchasePins} from "./purchase-authorisations";
export type SupplierOrderState="prepared"|"issued-recorded"|"acknowledged"|"cancelled";
export type SupplierOrder={id:string;purchaseId:string;reference:string;input:PurchaseInput;pins:PurchasePins;preparedBy:string;preparedAt:string;version:number;state:SupplierOrderState;lastReference:string;lastNote:string;lastActor:string;lastAt:string};
export const supplierOrderId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function supplierOrderRecordingEnabled(env:Record<string,string|undefined>){return env.KALETHON_SUPPLIER_ORDER_RECORDING_ENABLED==="true";}
function record(v:unknown){if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Invalid supplier order request.");return v as Record<string,unknown>;}
function text(v:unknown,min:number,max:number){if(typeof v!=="string"||v.trim().length<min||v.trim().length>max||/[\x00-\x1f]/.test(v))throw Error("Complete required evidence references.");return v.trim();}
export function parseSupplierPreparation(x:unknown){const v=record(x);if(Object.keys(v).sort().join(",")!=="note,purchaseId"||!supplierOrderId(v.purchaseId))throw Error("Choose an approved purchase.");return {purchaseId:v.purchaseId,note:text(v.note,20,500)};}
export type SupplierOrderCommand={id:string;version:number;next:"issued-recorded"|"acknowledged"|"cancelled";documentRef:string;note:string;confirmed:true};
export function parseSupplierEvent(x:unknown):SupplierOrderCommand{
 const v=record(x);
 if(Object.keys(v).sort().join(",")!=="confirmed,documentRef,id,next,note,version"||!supplierOrderId(v.id)||!Number.isSafeInteger(v.version)||Number(v.version)<1||Number(v.version)>3||!["issued-recorded","acknowledged","cancelled"].includes(String(v.next))||v.confirmed!==true)throw Error("Confirm the exact supplier-order evidence.");
 return {id:v.id,version:Number(v.version),next:v.next as SupplierOrderCommand["next"],documentRef:text(v.documentRef,3,180),note:text(v.note,20,500),confirmed:true};
}
export function validateSupplierEvent(order:SupplierOrder,cmd:SupplierOrderCommand,actor:string){
 if(order.id!==cmd.id||order.version!==cmd.version||!actor.trim())throw Error("Supplier order changed. Refresh.");
 if(order.state==="cancelled"||(cmd.next==="issued-recorded"&&(order.state!=="prepared"||order.preparedBy===actor.trim().toLowerCase()))||(cmd.next==="acknowledged"&&order.state!=="issued-recorded"))throw Error("Independent issuance review or valid transition required.");
 return true;
}
