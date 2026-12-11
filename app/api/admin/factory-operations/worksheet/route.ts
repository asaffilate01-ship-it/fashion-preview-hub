import {getAdminIdentity} from "@/lib/admin-auth";
import {isRecordId,draftProcurementWorksheet} from "@/lib/factory-operations";
import {latestFactoryRecord} from "@/db/factory-operations";
import {latestSample} from "@/db/manufacturing-samples";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(request:Request){
 const user=await getAdminIdentity();if(!user?.sections.some(s=>s==="production"||s==="overview"))return new Response("Factory operations access required.",{status:403,headers});
 const id=new URL(request.url).searchParams.get("id");if(!isRecordId(id))return new Response("Select a valid costing.",{status:400,headers});
 try{
  const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();
  const cost=await latestFactoryRecord(env.DB,id);
  if(!cost||cost.kind!=="costing")return new Response("Costing not found.",{status:404,headers});
  const supplier=await latestFactoryRecord(env.DB,cost.details.supplierId),sample=await latestSample(env.DB,cost.details.sampleId);
  if(!supplier||!sample)return new Response("Linked evidence is unavailable.",{status:409,headers});
  let content:string;try{content=draftProcurementWorksheet(cost,supplier,sample,new Date().toISOString());}catch{return new Response("Reviewed costing and current pinned supplier/sample revisions required.",{status:409,headers});}
  return new Response(content,{headers:{...headers,"Content-Type":"text/plain; charset=utf-8","Content-Disposition":"attachment; filename=\"KAL-procurement-"+id+"-draft.txt\""}});
 }catch{return new Response("Procurement evidence unavailable.",{status:503,headers});}
}
