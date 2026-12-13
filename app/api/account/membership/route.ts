import {headers} from "next/headers";
import {customerEmail} from "@/lib/customer-account-policy";
import {membershipEnabled,parseMemberCommand,pointsRate} from "@/lib/membership-policy";
import {readMembership,changeMembership} from "@/db/membership";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie, oai-authenticated-user-email","X-Robots-Tag":"noindex, nofollow"}});
async function identity(){return customerEmail((await headers()).get("oai-authenticated-user-email"));}
async function db(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return env.DB;}
export async function GET(request:Request){
 if(!membershipEnabled(process.env))return reply({message:"Membership trial unavailable."},503);
 const email=await identity();if(!email)return reply({message:"Sign in securely."},401);
 const limited=rateLimitResponse(request,"membership-read",30,60);if(limited)return limited;
 try{return reply({...await readMembership(await db(),email),rate:pointsRate(process.env)});}catch{return reply({message:"Membership register unavailable."},503);}
}
export async function POST(request:Request){
 if(!membershipEnabled(process.env))return reply({message:"Membership trial unavailable. Contact client services to withdraw."},503);
 const email=await identity();if(!email)return reply({message:"Sign in securely."},401);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Invalid site configuration."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 const limited=rateLimitResponse(request,"membership-write",15,60);if(limited)return limited;
 let cmd;try{cmd=parseMemberCommand(await readBoundedJson(request,1024));}catch(e){return reply({message:"Confirm current membership trial terms."},e instanceof BodyTooLargeError?413:400);}
 if(cmd.active&&pointsRate(process.env)===null)return reply({message:"Trial enrolment is not configured."},503);
 try{const database=await db();if(!await changeMembership(database,email,cmd,new Date().toISOString()))return reply({message:"Membership changed. Refresh before joining."},409);
 return reply({...await readMembership(database,email),rate:pointsRate(process.env)});
 }catch{return reply({message:"Membership could not be updated. Contact client services to withdraw."},503);}
}
