import {headers} from "next/headers";
import {customerEmail} from "@/lib/customer-account-policy";
import {editPilotEnabled,parseEditCommand} from "@/lib/account-edit-policy";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {featuredProducts} from "@/lib/featured-products";
import {readAccountEdit,writeAccountEdit} from "@/db/account-edit";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const known=new Set(featuredProducts.map(p=>p.slug));
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie, oai-authenticated-user-email","X-Robots-Tag":"noindex, nofollow"}});
async function identity(){return customerEmail((await headers()).get("oai-authenticated-user-email"));}
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error("DB unavailable");return env.DB;}
export async function GET(request:Request){
 if(!editPilotEnabled(process.env))return reply({message:"Account edit is not available."},503);
 const email=await identity();if(!email)return reply({message:"Sign in securely."},401);
 const limited=rateLimitResponse(request,"account-edit-read",30,60);if(limited)return limited;
 try{return reply(await readAccountEdit(await database(),email,known));}
 catch{return reply({message:"Account edit is unavailable. Your browser edit is unchanged."},503);}
}
export async function POST(request:Request){
 if(!editPilotEnabled(process.env))return reply({message:"Account edit is not available."},503);
 const email=await identity();if(!email)return reply({message:"Sign in securely."},401);
 let origin=new URL(request.url).origin;
 try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Account edit is unavailable."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 const limited=rateLimitResponse(request,"account-edit-write",20,60);if(limited)return limited;
 let cmd;try{cmd=parseEditCommand(await readBoundedJson(request,8000),known);}catch(e){return reply({message:"Invalid account edit or preference request."},e instanceof BodyTooLargeError?413:400);}
 try{
 const db=await database();
 if(!await writeAccountEdit(db,email,cmd,new Date().toISOString()))return reply({message:"Changed on another device. Refresh before saving."},409);
 return reply(await readAccountEdit(db,email,known));
 }catch{return reply({message:"Account edit could not be saved. Contact client services if you need to withdraw email preferences."},503);}
}
