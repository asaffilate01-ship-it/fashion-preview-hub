import {headers} from "next/headers";
import {customerEmail} from "@/lib/customer-account-policy";
import {teamTemplatesEnabled,parseTeamTemplateCommand} from "@/lib/team-designer";
import {listTeamTemplates,saveTeamTemplate,deleteTeamTemplate} from "@/db/team-templates";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie, oai-authenticated-user-email","X-Robots-Tag":"noindex, nofollow"}});
async function identity(){return customerEmail((await headers()).get("oai-authenticated-user-email"));}
async function db(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return env.DB;}
export async function GET(request:Request){
 if(!teamTemplatesEnabled(process.env))return reply({message:"Account kit templates are unavailable."},503);
 const email=await identity();if(!email)return reply({message:"Sign in to your KALËTHON account."},401);
 const limit=rateLimitResponse(request,"team-templates-read",30,60);if(limit)return limit;
 if(new URL(request.url).search)return reply({message:"Invalid query."},400);
 try{return reply({templates:await listTeamTemplates(await db(),email)});}catch{return reply({message:"Account templates unavailable. Browser drafts are unchanged."},503);}
}
export async function POST(request:Request){
 if(!teamTemplatesEnabled(process.env))return reply({message:"Account kit templates are unavailable."},503);
 const email=await identity();if(!email)return reply({message:"Sign in to your KALËTHON account."},401);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Invalid site configuration."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 const limit=rateLimitResponse(request,"team-templates-write",15,60);if(limit)return limit;
 let cmd;try{cmd=parseTeamTemplateCommand(await readBoundedJson(request,2048));}catch(e){return reply({message:"Invalid non-personal template request."},e instanceof BodyTooLargeError?413:400);}
 try{
 const database=await db();
 if(cmd.action==="save"){const saved=await saveTeamTemplate(database,email,cmd.style,new Date().toISOString());if(saved==="limit")return reply({message:"Maximum 30 templates. Remove an existing template before saving another."},409);}
 else await deleteTeamTemplate(database,email,cmd.id);
 return reply({templates:await listTeamTemplates(database,email)});
 }catch{return reply({message:"Account template could not be updated."},503);}
}
