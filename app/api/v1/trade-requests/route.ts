import {authorizePartner} from "@/lib/partner-access";
import {tradeEnabled,tradeDailyLimit,verifyTradeSignature,parseTradeRequest,partnerTradeStatus,validTradeId} from "@/lib/partner-trade";
import {BodyTooLargeError,readBoundedText} from "@/lib/bounded-json";
import {kalethonDepartments} from "@/lib/kalethon-departments";
import {divisionForDepartment} from "@/lib/kalethon-divisions";
import {rateLimitResponse} from "@/lib/rate-limit";
import {findPartnerTrade,receivePartnerTrade} from "@/db/partner-trade";
export const dynamic="force-dynamic";
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store","Vary":"Authorization"}});
const failed=(status:number)=>reply({error:status===401?"unauthorized":status===403?"forbidden":"unavailable"},status);
export async function GET(request:Request){
 if(request.headers.has("origin"))return failed(403);
 if(!tradeEnabled(process.env))return failed(503);
 const limited=rateLimitResponse(request,"partner-trade-read",60,60);if(limited)return limited;
 const access=await authorizePartner(process.env,request.headers.get("authorization"),"trade:request");if(!access.ok)return failed(access.status);
 const query=new URL(request.url).searchParams;
 if([...query.keys()].some(k=>k!=="externalId")||query.getAll("externalId").length!==1||!validTradeId(query.get("externalId")))return reply({error:"invalid_query"},400);
 try{const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();const row=await findPartnerTrade(env.DB,access.clientId,query.get("externalId")!);return row&&access.divisions.includes(row.division)?reply(partnerTradeStatus(row)):reply({error:"not_found"},404);}catch{return failed(503);}
}
export async function POST(request:Request){
 if(request.headers.has("origin"))return failed(403);
 if(!tradeEnabled(process.env))return failed(503);
 const limited=rateLimitResponse(request,"partner-trade-write",30,60);if(limited)return limited;
 const header=request.headers.get("authorization"),access=await authorizePartner(process.env,header,"trade:request");if(!access.ok)return failed(access.status);
 const limit=tradeDailyLimit(process.env);if(limit===null)return failed(503);
 if(new URL(request.url).search||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({error:"invalid_request"},400);
 let raw:string;try{raw=await readBoundedText(request,4096);}catch(e){return reply({error:"invalid_body"},e instanceof BodyTooLargeError?413:400);}
 if(!await verifyTradeSignature(header,request.headers.get("x-kalethon-timestamp"),request.headers.get("x-kalethon-signature"),raw,Date.now()))return failed(401);
 let payload;try{payload=parseTradeRequest(JSON.parse(raw),kalethonDepartments);}catch{return reply({error:"invalid_request"},400);}
 const division=divisionForDepartment(payload.department)?.id;if(!division||!access.divisions.includes(division))return failed(403);
 try{const {env}=await import("cloudflare:workers");if(!env.DB)throw Error();
 const result=await receivePartnerTrade(env.DB,access.clientId,division,payload,limit,new Date().toISOString());
 if(result.kind==="limited")return reply({error:"daily_limit"},429);
 if(result.kind==="conflict")return reply({error:"idempotency_conflict"},409);
 return reply(partnerTradeStatus(result.row),result.kind==="created"?201:200);
 }catch{return failed(503);}
}
