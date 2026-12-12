export const aiServices=["try-on","concierge"] as const;
export type AiService=(typeof aiServices)[number];
export function dailyAiLimit(env:Record<string,string|undefined>,service:AiService):number|null{
 if(service==="try-on"&&env.KALETHON_TRY_ON_ENABLED!=="true")return null;
 if(service==="concierge"&&env.KALETHON_CONCIERGE_PILOT!=="true")return null;
 const raw=env[service==="try-on"?"KALETHON_TRY_ON_DAILY_LIMIT":"KALETHON_CONCIERGE_DAILY_LIMIT"];
 if(!raw||!(/^[1-9][0-9]{0,4}$/).test(raw))return null;
 const count=Number(raw);
 return Number.isSafeInteger(count)&&count<=10000?count:null;
}
