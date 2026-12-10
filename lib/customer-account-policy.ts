// Disabled by default; only a verified, trusted Sites identity gateway may enable this pilot.
export function accountEnabled(env:Record<string,string|undefined>){
 return env.KALETHON_CUSTOMER_ACCOUNTS_ENABLED==="true"&&env.KALETHON_CUSTOMER_GATEWAY_VERIFIED==="true"&&(env.ADMIN_IDENTITY_PROVIDER||"sites")==="sites";
}
export function customerEmail(raw:string|null){
 const e=raw?.trim().toLowerCase()??"";
 return e.length<=254&&/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e)?e:null;
}
export const returnReasons=["Fit or size","Changed my mind","Faulty or damaged","Incorrect item","Other"] as const;
export function returnInput(body:unknown){
 if(!body||typeof body!=="object"||Array.isArray(body))throw Error("Invalid request.");
 const b=body as Record<string,unknown>;
 const orderNumber=typeof b.orderNumber==="string"?b.orderNumber.trim():"";
 const reason=typeof b.reason==="string"?b.reason:"";
 const notes=typeof b.notes==="string"?b.notes.trim():"";
 if(!/^KAL-[A-Za-z0-9-]{1,70}$/.test(orderNumber)||!(returnReasons as readonly string[]).includes(reason)||notes.length<10||notes.length>2000||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(notes))throw Error("Select an order and reason and describe your request (10–2000 characters).");
 return {orderNumber,reason,notes};
}
export type AccountOrder={orderNumber:string;createdAt:string;status:string;paymentStatus:string;fulfilmentStatus:string;currency:string;total:number;returnStatus:string|null};
export type AccountCursor={createdAt:string;orderNumber:string};
export function accountCursor(params:URLSearchParams):AccountCursor|null{
 const at=params.get("before"),number=params.get("order");
 if(at===null&&number===null)return null;
 if(!at||!number||!/^KAL-[A-Za-z0-9-]{1,70}$/.test(number)||at.length>35||!Number.isFinite(Date.parse(at)))throw Error("Invalid page cursor.");
 return {createdAt:at,orderNumber:number};
}
