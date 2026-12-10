import {NextResponse} from "next/server";
import {getAdminIdentity} from "@/lib/admin-auth";
import {manufacturingSpecs} from "@/lib/manufacturing-specs";
import {measurementsForFamily} from "@/lib/manufacturing-measurements";
import {validateSampleDetails,transitionSample} from "@/lib/manufacturing-sample-policy";
import {ensureSampleSchema,listSamples,sampleHistory,latestSample,createSample,appendSample} from "@/db/manufacturing-samples";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const validId=(id:unknown):id is string=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error("Missing binding");await ensureSampleSchema(env.DB);return env.DB;}
const details=(x:unknown)=>validateSampleDetails(x,manufacturingSpecs.map(s=>s.id),family=>measurementsForFamily(family).map(b=>b.id));
export async function GET(request:Request){
 const user=await getAdminIdentity();if(!user?.sections.some(s=>s==="production"||s==="overview"||s==="products"))return reply({message:"Manufacturing access required."},403);
 const id=new URL(request.url).searchParams.get("id");if(id&&!validId(id))return reply({message:"Invalid sample ID."},400);
 try{const db=await database();return reply(id?{history:await sampleHistory(db,id)}:{samples:await listSamples(db)});}catch{return reply({message:"Sample database unavailable. Verify the D1 binding and schema."},503);}
}
export async function POST(request:Request){
 const user=await getAdminIdentity();
 const production=Boolean(user?.sections.includes("production")),reviewer=Boolean(user?.sections.includes("overview"));
 if(!user||(!production&&!reviewer))return reply({message:"Production or review access required."},403);
 let origin=new URL(request.url).origin;
 try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Site origin invalid."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.includes("application/json"))return reply({message:"JSON required."},415);
 let body:Record<string,unknown>;
 try{const raw=await request.text();if(raw.length>20000)return reply({message:"Record too large."},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))throw Error();}catch{return reply({message:"Invalid sample request."},400);}
 if(body.action==="create"&&!production)return reply({message:"Production access required."},403);
 if(body.action!=="create"&&(!validId(body.id)||!Number.isSafeInteger(body.version)||Number(body.version)<1))return reply({message:"A sample ID and current revision are required."},400);
 try{
  if(body.action==="create"){const record=details(body.details);const db=await database();return reply({sample:await createSample(db,record,user.email)},201);}
  const db=await database();
  const current=await latestSample(db,String(body.id));if(!current)return reply({message:"Sample not found."},404);
  if(current.version!==body.version)return reply({message:"Sample changed. Reload before updating."},409);
  const next=transitionSample(current,body.action,{actor:user.email,production,reviewer,details:body.action==="save"||body.action==="submit"?details(body.details):undefined,note:body.note});
  return reply({sample:await appendSample(db,next,current.version)});
 }catch(error){
  // Do not return database diagnostics or internal SQL to clients.
  const message=error instanceof Error?error.message:"";
  const safe=/^(Invalid |Choose |A model-specific|Only production|Complete evidence|An independent|Record the review|Incomplete evidence|Unknown sample|Sample changed)/.test(message);
  return reply({message:safe?message:"Sample could not be saved. Verify database availability and retry."},safe?409:503);
 }
}
