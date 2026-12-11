import {NextResponse} from "next/server";
import {getAdminIdentity} from "@/lib/admin-auth";
import {receiptInput,countReview} from "@/lib/warehouse-receipts";
import {ensureReceiptSchema,listReceipts,recordReceipt,recordCountReview} from "@/db/warehouse-receipts";
import {ensureFactorySchema,latestFactoryRecord} from "@/db/factory-operations";
import {ensureSampleSchema,latestSample} from "@/db/manufacturing-samples";
import {isRecordId,costingTotal} from "@/lib/factory-operations";
export const dynamic="force-dynamic";
const reply=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();await ensureFactorySchema(env.DB);await ensureSampleSchema(env.DB);await ensureReceiptSchema(env.DB);return env.DB;}
export async function GET(){
 const user=await getAdminIdentity();
 if(!user?.sections.some(s=>s==="production"||s==="overview"))return reply({message:"Receiving access required."},403);
 try{return reply({receipts:await listReceipts(await database())});}catch{return reply({message:"Receiving register unavailable."},503);}
}
export async function POST(request:Request){
 const user=await getAdminIdentity();
 if(!user?.sections.some(s=>s==="production"||s==="overview"))return reply({message:"Receiving access required."},403);
 let origin=new URL(request.url).origin;
 try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Site configuration invalid."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.includes("application/json"))return reply({message:"JSON required."},415);
 let body:Record<string,unknown>;
 try{const raw=await request.text();if(raw.length>10000)return reply({message:"Record too large."},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))throw Error();}catch{return reply({message:"Invalid receipt request."},400);}
 const action=body.action;
 if(action==="receive"&&!user.sections.includes("production")||action==="review"&&!user.sections.includes("overview"))return reply({message:"Action not permitted."},403);
 if(action!=="receive"&&action!=="review")return reply({message:"Unknown receiving action."},400);
 try{
  const now=new Date().toISOString(),actor=user.email,db=await database();
  if(action==="receive"){
   const input=receiptInput(body.details),cost=await latestFactoryRecord(db,input.costingId);
   if(!cost||cost.kind!=="costing"||cost.status!=="reviewed")return reply({message:"Choose a reviewed costing."},409);
   const sample=await latestSample(db,cost.details.sampleId);
   // Physical arrivals may be reported even when a sample or supplier has been withdrawn.
   if(!sample)return reply({message:"Linked sample record is missing. Record the arrival separately for manual investigation."},409);
   const receipt=await recordReceipt(db,input,{supplierId:cost.details.supplierId,costingVersion:cost.version,sampleId:sample.id,model:sample.details.model,planned:costingTotal(cost.details).qty},actor,now);
   return reply({receipt},201);
  }
  if(!isRecordId(body.id))return reply({message:"Choose a receipt."},400);
  return reply({receipt:await recordCountReview(db,body.id,countReview(body.details),actor,now)});
 }catch(e){
  const message=e instanceof Error?e.message:"";
  const safe=/^(Complete |Enter |Invalid receipt|Invalid count|Record the count|Choose a reviewed|Delivery line|Independent review|Costing exceeds)/.test(message);
  return reply({message:safe?message:"Receiving record unavailable. Verify the database and retry."},safe?409:503);
 }
}
