import {NextResponse} from "next/server";
import {getAdminIdentity} from "@/lib/admin-auth";
import {costingTotal,costingPinsMatch,inspectionPinsMatch,isKind,isRecordId,qualifiedSupplier,transitionRecord,validateDetails,validDate,type FactoryRecord} from "@/lib/factory-operations";
import {ensureFactorySchema,listFactoryRecords,latestFactoryRecord,factoryHistory,persistFactoryRecord,hasFailedLot,type Dependency} from "@/db/factory-operations";
import {ensureSampleSchema,latestSample} from "@/db/manufacturing-samples";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error("Database unavailable.");await ensureFactorySchema(env.DB);await ensureSampleSchema(env.DB);return env.DB;}
function same(a:string,b:string){return a.trim().toLowerCase()===b.trim().toLowerCase();}
async function dependencies(db:D1Database,r:FactoryRecord,now:string):Promise<Dependency[]>{
 if(r.kind==="supplier")return [];
 const cost=r.kind==="costing"?r:await latestFactoryRecord(db,r.details.costingId);
 if(!cost||cost.kind!=="costing")throw Error("A costing record is required.");
 if(r.kind==="inspection"&&cost.status!=="reviewed")throw Error("Inspection requires a reviewed costing.");
 // Safety reports remain recordable even if related qualifications expire or are withdrawn.
 if(r.kind==="inspection"&&r.details.decision==="fail"){
  r.details={...r.details,_supplierId:cost.details.supplierId,_costingVersion:String(cost.version)};
  return [{table:"factory",id:cost.id,version:cost.version}];
 }
 if(r.kind==="costing"&&!validDate(cost.details.validUntil,now))throw Error("Quote has expired.");
 const supplier=await latestFactoryRecord(db,cost.details.supplierId);
 const sample=await latestSample(db,cost.details.sampleId);
 if(!supplier||!qualifiedSupplier(supplier,now))throw Error("A current qualified supplier is required.");
 if(!sample||sample.status!=="sample-approved"||!same(sample.details.supplier,supplier.details.legalName)||!same(sample.details.factory,supplier.details.factory))throw Error("An approved sample matching supplier and factory is required.");
 if(r.kind==="costing"){
  if(r.version>1&&!costingPinsMatch(cost,supplier,sample))throw Error("Evidence revisions changed or are unpinned. Create a fresh costing draft.");
  r.details={...r.details,_supplierVersion:String(supplier.version),_sampleVersion:String(sample.version)};
 }else{
  if(!costingPinsMatch(cost,supplier,sample))throw Error("Evidence revisions changed or are unpinned. Create a fresh costing draft.");
  if(r.version>1&&!inspectionPinsMatch(r,cost))throw Error("Inspection evidence changed or is unpinned. Create a fresh inspection.");
  if(Number(r.details.received)>costingTotal(cost.details).qty)throw Error("Inspection units exceed the planned costing quantity.");
  if(await hasFailedLot(db,supplier.id,r.details.lot))throw Error("Lot is quarantined by a failed report. A new pass cannot clear the hold.");
  r.details={...r.details,_supplierId:supplier.id,_costingVersion:String(cost.version)};
 }
 return [{table:"factory",id:supplier.id,version:supplier.version},{table:"sample",id:sample.id,version:sample.version},...(r.kind==="inspection"?[{table:"factory" as const,id:cost.id,version:cost.version}]:[])];
}
export async function GET(request:Request){
 const user=await getAdminIdentity();
 // Commercial cost and supplier data restricted to production and owner.
 if(!user?.sections.some(s=>s==="production"||s==="overview"))return reply({message:"Factory operations access required."},403);
 const params=new URL(request.url).searchParams,id=params.get("id"),kind=params.get("kind");
 if(id&&!isRecordId(id)||!id&&!isKind(kind))return reply({message:"Choose a record or department."},400);
 try{const db=await database();return reply(id?{history:await factoryHistory(db,id)}:{records:await listFactoryRecords(db,kind as "supplier"|"costing"|"inspection")});}catch{return reply({message:"Factory database unavailable."},503);}
}
export async function POST(request:Request){
 const user=await getAdminIdentity(),production=Boolean(user?.sections.includes("production")),reviewer=Boolean(user?.sections.includes("overview"));
 if(!user||(!production&&!reviewer))return reply({message:"Factory operations access required."},403);
 let origin=new URL(request.url).origin;
 try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Invalid site configuration."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.includes("application/json"))return reply({message:"JSON required."},415);
 let body:Record<string,unknown>;
 try{const raw=await request.text();if(raw.length>16000)return reply({message:"Record too large."},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))throw Error();}catch{return reply({message:"Invalid record request."},400);}
 if(body.action==="create"&&(!production||!isKind(body.kind)))return reply({message:"Production access and valid record type required."},403);
 if(body.action!=="create"&&(!isRecordId(body.id)||!Number.isSafeInteger(body.version)||Number(body.version)<1))return reply({message:"Record ID and current version required."},400);
 const now=new Date().toISOString(),actor=user.email.trim().toLowerCase();
 try{
  const db=await database();
  let next:FactoryRecord,expected=0;
  if(body.action==="create"){
   if(!isKind(body.kind))return reply({message:"Invalid record type."},400);
   next={id:crypto.randomUUID(),kind:body.kind,version:1,status:"draft",details:validateDetails(body.kind,body.details,now),createdBy:actor,actor,note:"Internal draft created",at:now};
  }else{
   const current=await latestFactoryRecord(db,String(body.id));
   if(!current)return reply({message:"Record not found."},404);
   if(current.version!==body.version)return reply({message:"Record changed. Refresh before updating."},409);
   expected=current.version;
   next=transitionRecord(current,body.action,{actor,production,reviewer,note:body.note},now);
  }
  const deps=next.status==="rejected"||next.status==="suspended"||next.status==="quarantined"?[]:await dependencies(db,next,now);
  // Failed reports remain recordable when a qualification is expired or suspended.
  return reply({record:await persistFactoryRecord(db,next,expected,deps)},expected?200:201);
 }catch(error){
  const msg=error instanceof Error?error.message:"";
  const safe=/^(Enter |Invalid record details|Valid-until|Choose |Classify |Critical defects|Costing exceeds|Only |An independent|Unknown record|A costing|Inspection requires|Quote has expired|A current|An approved|Inspection units|Evidence revisions|Inspection evidence|Lot is quarantined|Record or dependency)/.test(msg);
  return reply({message:safe?msg:"Factory record could not be saved. Verify database availability."},safe?409:503);
 }
}
