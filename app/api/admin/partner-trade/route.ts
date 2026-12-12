import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {parseTradeReview,tradeEnabled} from "@/lib/partner-trade";
import {listPartnerTrade,reviewPartnerTrade} from "@/db/partner-trade";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function authorised(){const staff=await getAdminIdentity();return staff?.sections.includes("questions")&&staff.sections.includes("handovers")?staff:null;}
export async function GET(){
 if(!await authorised())return reply({message:"Trade handover access required."},403);
 try{const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return reply({enabled:tradeEnabled(process.env),requests:await listPartnerTrade(env.DB)});}catch{return reply({message:"Partner register unavailable. Verify the migration and D1."},503);}
}
export async function POST(request:Request){
 const staff=await authorised();if(!staff)return reply({message:"Trade handover access required."},403);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Site configuration invalid."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 let input;try{input=parseTradeReview(await readBoundedJson(request,4096));}catch(e){return reply({message:"Enter a valid review and reference."},e instanceof BodyTooLargeError?413:400);}
 try{const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();const saved=await reviewPartnerTrade(env.DB,input.id,input.decision,input.note,staff.email,new Date().toISOString());return saved?reply({ok:true}):reply({message:"Request missing or already reviewed. Refresh the register."},409);}catch{return reply({message:"Review unavailable."},503);}
}
