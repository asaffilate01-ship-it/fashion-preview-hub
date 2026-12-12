import {NextResponse} from "next/server";
import {getAdminIdentity} from "@/lib/admin-auth";
import {correctiveInput,correctiveReview,validId} from "@/lib/corrective-actions";
import {ensureCorrectiveSchema,listFailures,listCorrectiveCases,submitCorrective,reviewCorrective} from "@/db/corrective-actions";
import {ensureFactorySchema} from "@/db/factory-operations";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function db(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();await ensureFactorySchema(env.DB);await ensureCorrectiveSchema(env.DB);return env.DB;}
export async function GET(request:Request){
 const user=await getAdminIdentity();
 if(!user?.sections.some(s=>s==="production"||s==="overview"))return reply({message:"Quality access required."},403);
 const failure=new URL(request.url).searchParams.get("failure");
 if(failure!==null&&!validId(failure))return reply({message:"Invalid failed inspection."},400);
 try{const database=await db();return reply(failure?{cases:await listCorrectiveCases(database,failure)}:{failures:await listFailures(database)});}catch{return reply({message:"Quality register unavailable."},503);}
}
export async function POST(request:Request){
 const user=await getAdminIdentity();
 if(!user?.sections.some(s=>s==="production"||s==="overview"))return reply({message:"Quality access required."},403);
 let origin=new URL(request.url).origin;
 try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Site configuration invalid."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.includes("application/json"))return reply({message:"JSON required."},415);
 let body:Record<string,unknown>;
 try{const raw=await request.text();if(raw.length>12000)return reply({message:"Record too large."},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))throw Error();}catch{return reply({message:"Invalid request."},400);}
 const action=body.action;
 if(action==="submit"&&!user.sections.includes("production")||action==="review"&&!user.sections.includes("overview"))return reply({message:"Action not permitted."},403);
 if(action!=="submit"&&action!=="review")return reply({message:"Unknown quality action."},400);
 try{
  const now=new Date().toISOString(),database=await db();
  if(action==="submit")return reply({record:await submitCorrective(database,correctiveInput(body.details),user.email,now)},201);
  if(!validId(body.id))return reply({message:"Choose a corrective record."},400);
  return reply({record:await reviewCorrective(database,body.id,correctiveReview(body.details),user.email,now)});
 }catch(e){const message=e instanceof Error?e.message:"";const safe=/^(Complete |Invalid corrective|Invalid review|Choose |Record the review|Failure revision|Independent review)/.test(message);return reply({message:safe?message:"Quality record could not be saved."},safe?409:503);}
}
