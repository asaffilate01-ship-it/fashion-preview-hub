import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {parseInvoice,parseInvoiceReview,supplierInvoiceEnabled} from "@/lib/supplier-invoice";
import {listSupplierInvoices,listInvoiceOrders,submitSupplierInvoice,reviewSupplierInvoice} from "@/db/supplier-invoices";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return env.DB;}
export async function GET(){const u=await getAdminIdentity();if(!u?.sections.some(s=>s==="overview"||s==="production"))return reply({message:"Production or owner access required."},403);
 try{const db=await database();return reply({enabled:supplierInvoiceEnabled(process.env),invoices:await listSupplierInvoices(db),orders:await listInvoiceOrders(db)});}catch{return reply({message:"Invoice evidence register unavailable. Verify explicit migrations."},503);}
}
export async function POST(request:Request){
 const u=await getAdminIdentity();if(!u?.sections.some(s=>s==="overview"||s==="production"))return reply({message:"Production or owner access required."},403);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Invalid site configuration."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!supplierInvoiceEnabled(process.env))return reply({message:"Invoice evidence recording disabled."},503);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 let body:Record<string,unknown>;try{const x=await readBoundedJson(request,4096);if(!x||typeof x!=="object"||Array.isArray(x))throw Error();body=x as Record<string,unknown>;}catch(e){return reply({message:"Invalid request."},e instanceof BodyTooLargeError?413:400);}
 if(body.action!=="submit"&&body.action!=="review")return reply({message:"Unknown action."},400);
 if(body.action==="submit"&&!u.sections.includes("production")||body.action==="review"&&!u.sections.includes("overview"))return reply({message:"Action not permitted."},403);
 const now=new Date().toISOString();
 try{const db=await database();if(body.action==="submit")return reply({invoice:await submitSupplierInvoice(db,parseInvoice(body.details,now.slice(0,10)),u.email,now)},201);
 const x=parseInvoiceReview(body.details);return reply({invoice:await reviewSupplierInvoice(db,x.id,x.decision,x.note,u.email,now)});
 }catch(e){const m=e instanceof Error?e.message:"";return /^(Duplicate invoice|Independent review|Confirm |Complete |Use the actual)/.test(m)?reply({message:m},409):reply({message:"Invoice evidence could not be recorded. Reconcile the register before retrying."},503);}
}
