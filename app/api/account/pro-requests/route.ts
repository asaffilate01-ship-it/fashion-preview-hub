import {headers} from "next/headers";
import {customerEmail} from "@/lib/customer-account-policy";
import {proAccountEnabled,proAccountCursor} from "@/lib/pro-account-policy";
import {listTrackedQuotes} from "@/db/pro-account";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie, oai-authenticated-user-email","X-Robots-Tag":"noindex, nofollow"}});
export async function GET(request:Request){
 if(!proAccountEnabled(process.env))return reply({message:"Professional account tracking is unavailable."},503);
 const email=customerEmail((await headers()).get("oai-authenticated-user-email"));if(!email)return reply({message:"Sign in securely to view your enquiries."},401);
 const limited=rateLimitResponse(request,"pro-account-read",30,60);if(limited)return limited;
 let cursor;try{cursor=proAccountCursor(new URL(request.url).searchParams);}catch{return reply({message:"Invalid page cursor."},400);}
 try{const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return reply(await listTrackedQuotes(env.DB,email,cursor,new Date().toISOString()));}catch{return reply({message:"Professional enquiries unavailable. Contact client services."},503);}
}
