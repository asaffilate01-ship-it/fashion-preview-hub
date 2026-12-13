import {getAdminIdentity} from "@/lib/admin-auth";
import {membershipEnabled,pointsRate,parsePointAction,trialCredit,validatePointEvidence} from "@/lib/membership-policy";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {refundReviewSettings,reviewStripeRefunds} from "@/lib/refund-review";
import {loadPointOrder,creditTrialPoints,reverseTrialPoints} from "@/db/membership";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
export async function POST(request:Request){
 const user=await getAdminIdentity("overview");if(!user?.sections.includes("orders"))return reply({message:"Owner and order access required."},403);
 let origin=new URL(request.url).origin;try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Invalid site configuration."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 const settings=refundReviewSettings(process.env),rate=pointsRate(process.env);
 if(!membershipEnabled(process.env)||process.env.KALETHON_TRIAL_POINTS_ENABLED!=="true"||settings?.mode!=="test")return reply({message:"Trial posting disabled. Explicit trial flag and restricted Stripe TEST read key required."},503);
 const limited=rateLimitResponse(request,"trial-points",10,60);if(limited)return limited;
 let action;try{action=parsePointAction(await readBoundedJson(request,2048));}catch(e){return reply({message:"Confirm order and review reference."},e instanceof BodyTooLargeError?413:400);}
 if(action.action==="credit"&&rate===null)return reply({message:"Trial points rate not configured."},503);
 try{
 const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();
 const order=await loadPointOrder(env.DB,action.orderNumber);
 if(!order||!/^cs_test_[A-Za-z0-9]{1,200}$/.test(order.sessionId))return reply({message:"Eligible test order not found."},404);
 const evidence=await reviewStripeRefunds(order,settings),now=new Date().toISOString();
 validatePointEvidence(order,evidence,now);
 const ok=action.action==="credit"?await creditTrialPoints(env.DB,order,evidence,rate!,trialCredit(order,evidence,rate!,now),action.note,user.email.trim().toLowerCase(),now):await reverseTrialPoints(env.DB,order,evidence,action.note,user.email.trim().toLowerCase(),now);
 return ok?reply({ok:true,orderNumber:order.orderNumber,action:action.action,notice:"Non-redeemable test ledger only."},201):reply({message:"No trial entry posted: duplicate, changed order, missing membership or required evidence."},409);
 }catch(e){const m=e instanceof Error?e.message:"";return reply({message:/^(Only completed|Current matching|No eligible)/.test(m)?m:"Trial evidence unavailable. No posting confirmed; reconcile before retry."},/^(Only completed|Current matching|No eligible)/.test(m)?409:503);}
}
