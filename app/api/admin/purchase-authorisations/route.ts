import {NextResponse} from "next/server";
import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {isRecordId} from "@/lib/factory-operations";
import {purchaseInput,purchasePins,purchaseReview,validatePurchaseQuantity} from "@/lib/purchase-authorisations";
import {latestFactoryRecord,listFactoryRecords} from "@/db/factory-operations";
import {latestSample} from "@/db/manufacturing-samples";
import {getPurchaseRequest,listPurchaseRequests,submitPurchaseRequest,reviewPurchaseRequest} from "@/db/purchase-authorisations";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function dbBinding(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error("DB unavailable");return env.DB;}
export async function GET(){
 const user=await getAdminIdentity();
 if(!user?.sections.some(s=>s==="overview"||s==="production"))return reply({message:"Procurement access required."},403);
 try{const db=await dbBinding();const [requests,costings]=await Promise.all([listPurchaseRequests(db),listFactoryRecords(db,"costing")]);return reply({requests,costings:costings.filter(r=>r.status==="reviewed")});}
 catch{return reply({message:"Purchase register unavailable. Verify the explicit purchase authorisation migration and factory evidence tables."},503);}
}
export async function POST(request:Request){
 const user=await getAdminIdentity();
 if(!user?.sections.some(s=>s==="overview"||s==="production"))return reply({message:"Procurement access required."},403);
 let origin=new URL(request.url).origin;
 try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Site configuration invalid."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.includes("application/json"))return reply({message:"JSON required."},415);
 let body:Record<string,unknown>;
 try{const value=await readBoundedJson(request,16000);if(!value||typeof value!=="object"||Array.isArray(value))throw Error();body=value as Record<string,unknown>;}catch(e){return reply({message:"Invalid or oversized request."},e instanceof BodyTooLargeError?413:400);}
 if(body.action==="submit"&&!user.sections.includes("production")||body.action==="review"&&!user.sections.includes("overview"))return reply({message:"Action not permitted."},403);
 if(body.action!=="submit"&&body.action!=="review")return reply({message:"Unknown action."},400);
 const now=new Date().toISOString(),actor=user.email.trim().toLowerCase();
 try{
 const db=await dbBinding();
 if(body.action==="submit"){
  const input=purchaseInput(body.details,now),cost=await latestFactoryRecord(db,input.costingId);
  if(!cost||cost.kind!=="costing"||cost.version!==input.costingVersion)return reply({message:"Choose the current reviewed costing."},409);
  const [supplier,sample]=await Promise.all([latestFactoryRecord(db,cost.details.supplierId),latestSample(db,cost.details.sampleId)]);
  if(!supplier||!sample)return reply({message:"Current supplier and sample evidence required."},409);
  const pins=purchasePins(cost,supplier,sample,now);validatePurchaseQuantity(input,pins);
  return reply({request:await submitPurchaseRequest(db,input,pins,actor,now)},201);
 }
 if(!isRecordId(body.id))return reply({message:"Choose a purchase request."},400);
 const row=await getPurchaseRequest(db,body.id);if(!row)return reply({message:"Request not found."},404);
 const review=purchaseReview(body.details);
 if(review.decision==="approved"&&row.input.deliveryBy<now.slice(0,10))return reply({message:"Delivery date has passed; a new reviewed costing is required."},409);
 return reply({request:await reviewPurchaseRequest(db,row,review,actor,now)});
 }catch(e){const m=e instanceof Error?e.message:"";const safe=/^(Complete required|Invalid purchase|Select the|Enter a valid|Enter a variant|Invalid variant|Enter distinct|Quantity exceeds|Variant quantities|Invalid review|Choose approve|Current reviewed|Invalid reviewed|Costing already|Independent review)/.test(m);return reply({message:safe?m:"Purchase register unavailable. Verify the database migration and evidence."},safe?409:503);}
}
