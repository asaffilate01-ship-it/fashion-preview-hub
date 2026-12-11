import {NextResponse} from "next/server";
import {getAdminIdentity} from "@/lib/admin-auth";
import {featuredProducts} from "@/lib/featured-products";
import {manufacturingSpecs} from "@/lib/manufacturing-specs";
import {isRecordId} from "@/lib/factory-operations";
import {releaseChecks} from "@/lib/product-release-evidence";
import {catalogueEvidenceProduct,releaseCatalogue} from "@/db/product-release-evidence";
import {latestFactoryRecord,hasFailedLot} from "@/db/factory-operations";
import {latestSample} from "@/db/manufacturing-samples";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(request:Request){
 const user=await getAdminIdentity();
 if(!user||(!user.sections.includes("overview")&&!(user.sections.includes("production")&&user.sections.includes("products"))))return reply({message:"Product and production access required."},403);
 const params=new URL(request.url).searchParams,sku=params.get("sku"),sampleId=params.get("sample"),costingId=params.get("costing"),inspectionId=params.get("inspection");
 if(sku!==null&&(sku.length===0||sku.length>120||/[\x00-\x1f]/.test(sku)))return reply({message:"Invalid SKU."},400);
 if([sampleId,costingId,inspectionId].some(id=>id!==null&&!isRecordId(id)))return reply({message:"Invalid evidence reference."},400);
 try{
  const {env}=await import("cloudflare:workers");if(!env.DB)throw Error("missing DB");
  if(sku===null)return reply({products:await releaseCatalogue(env.DB)});
  const product=await catalogueEvidenceProduct(env.DB,sku);
  if(!product)return reply({checks:releaseChecks({product:null,sample:null,costing:null,supplier:null,inspection:null,designColour:null,knownFamily:false},new Date().toISOString())});
  // Read existing records only. An uninitialised evidence register is not a verified empty register.
  const sample=sampleId?await latestSample(env.DB,sampleId):null;
  const costing=costingId?await latestFactoryRecord(env.DB,costingId):null;
  const inspection=inspectionId?await latestFactoryRecord(env.DB,inspectionId):null;
  const supplier=costing?.kind==="costing"?await latestFactoryRecord(env.DB,costing.details.supplierId):null;
  const design=featuredProducts.find(p=>p.sku===product.sku);
  const lotBlocked=Boolean(inspection?.kind==="inspection"&&costing?.kind==="costing"&&await hasFailedLot(env.DB,costing.details.supplierId,inspection.details.lot));
  const checks=releaseChecks({product,sample,costing,supplier,inspection,lotBlocked,designColour:design?.colour??null,knownFamily:Boolean(sample&&manufacturingSpecs.some(s=>s.id===sample.details.family))},new Date().toISOString());
  return reply({checks});
 }catch{return reply({message:"Evidence could not be read. Verify the catalogue and initialise the authorised sample/factory registers before checking evidence."},503);}
}
