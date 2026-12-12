import {dailyAiLimit,type AiService} from "@/lib/ai-admission-policy";
import {reserveDailyAiRequest} from "@/db/ai-admission";
export type Admission="admitted"|"unavailable"|"limited";
export async function admitAiRequest(service:AiService):Promise<Admission>{
 const limit=dailyAiLimit(process.env,service);
 if(limit===null)return "unavailable";
 try{
 const {env}=await import("cloudflare:workers");
 if(!env.DB)return "unavailable";
 return await reserveDailyAiRequest(env.DB,service,limit,new Date())?"admitted":"limited";
 }catch{return "unavailable";}
}
