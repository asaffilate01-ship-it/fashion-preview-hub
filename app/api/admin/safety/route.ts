import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {parseSafetyCase,safetyId,safetyRecordingEnabled} from "@/lib/safety-hold";
import {listSafetyCases,getSafetyCase,safetyCaseOrders,openSafetyCase} from "@/db/safety-hold";
export const dynamic="force-dynamic";
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function owner(){const u=await getAdminIdentity("overview");return u?.sections.includes("orders")&&u.sections.includes("products")&&u.sections.includes("inventory")?u:null;}
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return env.DB;}
export async function GET(request:Request){
 if(!await owner())return reply({message:"Owner, product, inventory and order access required."},403);
 const p=new URL(request.url).searchParams,id=p.get("id"),after=p.get("after");
 if([...p.keys()].some(k=>!["id","after"].includes(k)||p.getAll(k).length!==1)||(id!==null&&!safetyId(id))||(after!==null&&(!id||!/^KAL-[A-Za-z0-9-]{1,70}$/.test(after))))return reply({message:"Invalid case cursor."},400);
 try{const db=await database();if(!id)return reply({enabled:safetyRecordingEnabled(process.env),cases:await listSafetyCases(db)});
 const c=await getSafetyCase(db,id);if(!c)return reply({message:"Case not found."},404);
 const rows=await safetyCaseOrders(db,id,after),orders=rows.slice(0,100);return reply({case:c,orders,next:rows.length>100?orders.at(-1)?.orderNumber??null:null});
 }catch{return reply({message:"Safety register unavailable. Verify all explicit migration objects."},503);}
}
export async function POST(request:Request){
 const u=await owner();if(!u)return reply({message:"Owner, product, inventory and order access required."},403);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Invalid site configuration."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 if(!safetyRecordingEnabled(process.env))return reply({message:"Safety register not enabled. Use your emergency withdrawal procedure."},503);
 let input;try{input=parseSafetyCase(await readBoundedJson(request,4096));}catch(e){return reply({message:"Confirm SKU and actual safety evidence."},e instanceof BodyTooLargeError?413:400);}
 try{return reply({case:await openSafetyCase(await database(),input,u.email,new Date().toISOString())},201);}
 catch(e){return reply({message:e instanceof Error&&e.message.startsWith("SKU missing")?e.message:"Safety withdrawal not confirmed. Immediately use the emergency procedure and reconcile the register."},e instanceof Error&&e.message.startsWith("SKU missing")?409:503);}
}
