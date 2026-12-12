import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {refundReviewSettings,reviewStripeRefunds,type RefundOrder} from "@/lib/refund-review";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
export async function POST(request:Request){
 const staff=await getAdminIdentity("overview");if(!staff||!staff.sections.includes("orders"))return reply({message:"Owner and order access required."},403);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Site configuration invalid."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 const settings=refundReviewSettings(process.env);if(!settings)return reply({message:"Provider review is disabled until a dedicated restricted read key and explicit approval are configured."},503);
 const limited=rateLimitResponse(request,"refund-review",10,60);if(limited)return limited;
 let body:unknown;try{body=await readBoundedJson(request,1024);}catch(e){return reply({message:"Invalid review request."},e instanceof BodyTooLargeError?413:400);}
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).join(",")!=="orderNumber"||typeof (body as {orderNumber?:unknown}).orderNumber!=="string"||!/^KAL-[0-9]{8,12}$/.test((body as {orderNumber:string}).orderNumber))return reply({message:"Enter a valid order number."},400);
 try{
 const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();
 const order=await env.DB.prepare("SELECT order_number AS orderNumber,stripe_session_id AS sessionId,currency,total FROM commerce_orders WHERE order_number=?").bind((body as {orderNumber:string}).orderNumber).first<RefundOrder>();
 if(!order)return reply({message:"Order not found."},404);
 return reply(await reviewStripeRefunds(order,settings));
 }catch{return reply({message:"Provider evidence unavailable or not fully matched. Review the order in Stripe; no local status has changed."},502);}
}
