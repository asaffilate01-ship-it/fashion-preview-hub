import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {refundReviewSettings,reviewStripeRefunds} from "@/lib/refund-review";
import {observationEnabled,observationOrderNumber,parseObservationRequest,validateObservation} from "@/lib/refund-observation";
import {loadObservationOrder,listRefundObservations,recordRefundObservation} from "@/db/refund-observations";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function owner(){const u=await getAdminIdentity("overview");return u?.sections.includes("orders")?u:null;}
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return env.DB;}
export async function GET(request:Request){
 if(!await owner())return reply({message:"Owner and order access required."},403);
 const params=new URL(request.url).searchParams,number=params.get("orderNumber");
 if([...params.keys()].some(k=>k!=="orderNumber")||params.getAll("orderNumber").length!==1||!observationOrderNumber(number))return reply({message:"Enter a valid order number."},400);
 try{const db=await database(),order=await loadObservationOrder(db,number);if(!order)return reply({message:"Order not found."},404);
 return reply({orderNumber:number,enabled:observationEnabled(process.env)&&Boolean(refundReviewSettings(process.env)),localPaymentStatus:order.paymentStatus,observations:await listRefundObservations(db,order)});
 }catch{return reply({message:"Observation register unavailable. Verify explicit migration."},503);}
}
export async function POST(request:Request){
 const staff=await owner();if(!staff)return reply({message:"Owner and order access required."},403);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Invalid site configuration."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 const settings=refundReviewSettings(process.env);
 if(!observationEnabled(process.env)||!settings)return reply({message:"Observation posting disabled. Verified restricted read key and explicit recording flag required."},503);
 const limited=rateLimitResponse(request,"refund-observation",6,60);if(limited)return limited;
 let input;try{input=parseObservationRequest(await readBoundedJson(request,2048));}catch(e){return reply({message:"Confirm the order and actual evidence reference."},e instanceof BodyTooLargeError?413:400);}
 try{
 const db=await database(),order=await loadObservationOrder(db,input.orderNumber);if(!order)return reply({message:"Order not found."},404);
 const evidence=await reviewStripeRefunds(order,settings),now=new Date().toISOString(),mode=settings.mode==="live"?"live":"test";
 validateObservation(order,evidence,mode,now);
 const saved=await recordRefundObservation(db,order,evidence,mode,input.note,staff.email,now);
 if(!saved)return reply({message:"Order or observation changed. Refresh the register and reconcile before retrying."},409);
 return reply({observation:saved},201);
 }catch{return reply({message:"Provider observation not confirmed. Verify provider evidence and register; no payment or stock state was changed."},503);}
}
