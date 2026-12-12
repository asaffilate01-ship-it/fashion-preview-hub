import type {AiService} from "@/lib/ai-admission-policy";
// Atomic D1 statement, shared by all worker isolates. Failed/uncertain provider calls still consume an admission.
export async function reserveDailyAiRequest(db:D1Database,service:AiService,limit:number,now:Date){
 if(!["try-on","concierge"].includes(service)||!Number.isSafeInteger(limit)||limit<1||limit>10000||!Number.isFinite(now.getTime()))throw Error("Invalid request ceiling.");
 const day=now.toISOString().slice(0,10);
 const result=await db.prepare("INSERT INTO commerce_ai_daily_admissions(service,utc_day,admitted) VALUES(?,?,1) ON CONFLICT(service,utc_day) DO UPDATE SET admitted=admitted+1 WHERE admitted<?").bind(service,day,limit).run();
 return result.meta?.changes===1;
}
