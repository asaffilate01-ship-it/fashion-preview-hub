import {NextResponse} from "next/server";
import {headers} from "next/headers";
import {accountEnabled,customerEmail,accountCursor,returnInput} from "@/lib/customer-account-policy";
import {customerOrders,requestCustomerReturn} from "@/db/customer-account";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie, oai-authenticated-user-email","X-Robots-Tag":"noindex, nofollow"}});
async function identity(){if(!accountEnabled(process.env))return null;return customerEmail((await headers()).get("oai-authenticated-user-email"));}
export async function GET(request:Request){
 if(!accountEnabled(process.env))return reply({message:"Online account service is not available. Contact client services."},503);
 const email=await identity();if(!email)return reply({message:"Sign in with the verified email used at checkout."},401);
 const limited=rateLimitResponse(request,"account-orders",30,60);if(limited)return limited;
 let cursor;try{cursor=accountCursor(new URL(request.url).searchParams);}catch{return reply({message:"Invalid page cursor."},400);}
 try{const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();return reply(await customerOrders(env.DB,email,cursor));}catch{return reply({message:"Order history unavailable. Please contact client services."},503);}
}
export async function POST(request:Request){
 if(!accountEnabled(process.env))return reply({message:"Online account service is not available. Contact client services."},503);
 const email=await identity();if(!email)return reply({message:"Sign in with the verified email used at checkout."},401);
 let origin=new URL(request.url).origin;
 try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Account service unavailable."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.includes("application/json"))return reply({message:"JSON required."},415);
 const limited=rateLimitResponse(request,"account-returns",5,300);if(limited)return limited;
 let input;try{const raw=await request.text();if(raw.length>10000)return reply({message:"Request too large."},413);input=returnInput(JSON.parse(raw));}catch{return reply({message:"Select an order, a reason and describe your request."},400);}
 try{const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();
  const result=await requestCustomerReturn(env.DB,email,input,new Date().toISOString());
  return result?reply({returnStatus:result.status}):reply({message:"This order is not available in your account."},404);
 }catch{return reply({message:"Return request could not be recorded. Contact client services."},503);}
}
