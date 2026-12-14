export type SafetyCase={id:string;sku:string;lotReference:string;reason:string;reference:string;actor:string;openedAt:string;affectedOrders:number};
export type SafetyOrder={orderNumber:string;status:string;paymentStatus:string;fulfilmentStatus:string;createdAt:string};
export const safetyId=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
export const safetySku=(x:unknown):x is string=>typeof x==="string"&&/^[A-Z0-9][A-Z0-9_-]{0,99}$/.test(x);
function text(x:unknown,min:number,max:number){if(typeof x!=="string"||x.trim().length<min||x.trim().length>max||/[\x00-\x1f]/.test(x))throw Error("Complete safety evidence.");return x.trim();}
export function parseSafetyCase(x:unknown){
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid safety request.");
 const v=x as Record<string,unknown>;
 if(Object.keys(v).sort().join(",")!=="confirmed,lotReference,reason,reference,sku"||v.confirmed!==true||!safetySku(v.sku))throw Error("Confirm entire-SKU withdrawal.");
 return {sku:v.sku,lotReference:text(v.lotReference,1,180),reason:text(v.reason,30,1000),reference:text(v.reference,3,180)};
}
export function safetyRecordingEnabled(env:Record<string,string|undefined>){return env.KALETHON_SAFETY_HOLD_ENABLED==="true";}
export type SafetyInput=ReturnType<typeof parseSafetyCase>;
