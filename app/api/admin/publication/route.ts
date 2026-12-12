import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {featuredProducts} from "@/lib/featured-products";
import {parsePublicationInput,parsePublicationReview,parsePublicationCommit,publicationEnabled,publicationId} from "@/lib/publication-policy";
import {listStockReleases} from "@/db/receipt-stock-release";
import {listPublicationRequests,getPublicationRequest,submitPublication,reviewPublication,publishReviewedProduct} from "@/db/product-publication";
export const dynamic="force-dynamic";
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function dbBinding(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return env.DB;}
export async function GET(){
 const user=await getAdminIdentity();if(!user?.sections.includes("products")||!user.sections.includes("inventory"))return reply({message:"Product and inventory access required."},403);
 try{const db=await dbBinding();return reply({enabled:publicationEnabled(process.env),requests:await listPublicationRequests(db),releases:await listStockReleases(db)});}catch{return reply({message:"Publication register unavailable. Verify D1 and explicit migrations."},503);}
}
export async function POST(request:Request){
 const user=await getAdminIdentity();if(!user?.sections.includes("products")||!user.sections.includes("inventory"))return reply({message:"Product and inventory access required."},403);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Site configuration invalid."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 let body:Record<string,unknown>;try{const value=await readBoundedJson(request,8192);if(!value||typeof value!=="object"||Array.isArray(value))throw Error();body=value as Record<string,unknown>;}catch(e){return reply({message:"Invalid request."},e instanceof BodyTooLargeError?413:400);}
 const action=body.action,details=body.details;
 if(!["submit","review","publish"].includes(String(action)))return reply({message:"Unknown action."},400);
 if(action!=="submit"&&(!user.sections.includes("overview")||!user.sections.includes("production")))return reply({message:"Independent owner review required."},403);
 if(action==="publish"&&!publicationEnabled(process.env))return reply({message:"Publication is disabled until maintenance is explicitly enabled and checkout paused."},503);
 try{
 const db=await dbBinding(),now=new Date().toISOString();
 if(action==="submit"){const input=parsePublicationInput(details),design=featuredProducts.find(p=>p.sku===input.sku);if(!design)return reply({message:"Only existing exact apparel designs qualify."},409);return reply({request:await submitPublication(db,input,design,user.email,now)},201);}
 const parsed=action==="review"?parsePublicationReview(details):parsePublicationCommit(details);
 if(!publicationId(parsed.id))return reply({message:"Invalid reference."},400);
 const q=await getPublicationRequest(db,parsed.id);if(!q)return reply({message:"Request not found."},404);
 const design=featuredProducts.find(p=>p.sku===q.candidate.sku);if(!design)return reply({message:"Design no longer eligible."},409);
 if(action==="review"&&"decision" in parsed)return reply({request:await reviewPublication(db,q,design,parsed.decision,parsed.note,user.email,now)});
 return reply(await publishReviewedProduct(db,q,design,user.email,parsed.note,now));
 }catch(e){const m=e instanceof Error?e.message:"";return /^(No eligible|Already requested|Independent |Publication blocked|Complete |Invalid review|Explicit publication)/.test(m)?reply({message:m},409):reply({message:"Publication service unavailable. Verify schema and current evidence."},503);}
}
