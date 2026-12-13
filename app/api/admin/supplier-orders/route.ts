import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {parseSupplierPreparation,parseSupplierEvent,validateSupplierEvent,supplierOrderRecordingEnabled} from "@/lib/supplier-order-policy";
import {getPurchaseRequest,listPurchaseRequests,listSupplierOrders,getSupplierOrder,prepareSupplierOrder,recordSupplierOrderEvent} from "@/db/purchase-authorisations";
export const dynamic="force-dynamic";
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return env.DB;}
export async function GET(){
 const user=await getAdminIdentity();if(!user?.sections.some(s=>s==="production"||s==="overview"))return reply({message:"Production or owner access required."},403);
 try{const db=await database(),[orders,purchases]=await Promise.all([listSupplierOrders(db),listPurchaseRequests(db)]);return reply({enabled:supplierOrderRecordingEnabled(process.env),orders,purchases:purchases.filter(p=>p.decision==="approved")});}catch{return reply({message:"Supplier order register unavailable. Verify explicit migrations."},503);}
}
export async function POST(request:Request){
 const user=await getAdminIdentity();if(!user?.sections.some(s=>s==="production"||s==="overview"))return reply({message:"Production or owner access required."},403);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Invalid site configuration."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 let body:Record<string,unknown>;try{const v=await readBoundedJson(request,4096);if(!v||typeof v!=="object"||Array.isArray(v))throw Error();body=v as Record<string,unknown>;}catch(e){return reply({message:"Invalid request."},e instanceof BodyTooLargeError?413:400);}
 if(body.action!=="prepare"&&body.action!=="event")return reply({message:"Unknown action."},400);
 if(body.action==="prepare"&&!user.sections.includes("production")||body.action==="event"&&!user.sections.includes("overview"))return reply({message:"Action not permitted."},403);
 if(body.action==="event"&&!supplierOrderRecordingEnabled(process.env))return reply({message:"External evidence recording disabled."},503);
 try{
 const db=await database(),now=new Date().toISOString();
 if(body.action==="prepare"){const input=parseSupplierPreparation(body.details),p=await getPurchaseRequest(db,input.purchaseId);if(!p)return reply({message:"Purchase not found."},404);return reply({order:await prepareSupplierOrder(db,p,input.note,user.email,now)},201);}
 const cmd=parseSupplierEvent(body.details),order=await getSupplierOrder(db,cmd.id);if(!order)return reply({message:"Supplier order not found."},404);
 validateSupplierEvent(order,cmd,user.email);
 return reply({order:await recordSupplierOrderEvent(db,order,cmd,user.email,now)});
 }catch(e){const m=e instanceof Error?e.message:"";return /^(Current approved|Purchase already|Independent |Supplier order changed|Complete |Choose |Confirm )/.test(m)?reply({message:m},409):reply({message:"Supplier register unavailable. Verify schema and evidence."},503);}
}
