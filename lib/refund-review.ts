export type RefundOrder={orderNumber:string;sessionId:string;currency:string;total:number};
export type RefundReview={orderNumber:string;currency:"gbp";paidMinorUnits:number;confirmedRefundMinorUnits:number;pendingMinorUnits:number;successfulCount:number;pendingCount:number;failedCount:number;canceledCount:number;state:"none-confirmed"|"partial-confirmed"|"full-confirmed";observedAt:string};
export function refundReviewSettings(env:Record<string,string|undefined>){
 const key=env.KALETHON_STRIPE_REFUND_READ_KEY?.trim();
 if(env.KALETHON_REFUND_RECONCILIATION_ENABLED!=="true"||!key||!/^rk_(test|live)_[A-Za-z0-9]+$/.test(key))return null;
 return {key,mode:key.startsWith("rk_live_")?"live":"test"};
}
async function boundedProviderJson(response:Response){
 const size=response.headers.get("content-length");
 if(size!==null&&(!/^\d+$/.test(size)||Number(size)>1048576))throw Error("Provider response too large.");
 const reader=response.body?.getReader();if(!reader)throw Error("Missing provider response.");
 let bytes=0,raw="";const decoder=new TextDecoder("utf-8",{fatal:true});
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1048576){await reader.cancel().catch(()=>{});throw Error("Provider response too large.");}raw+=decoder.decode(value,{stream:true});}return JSON.parse(raw+decoder.decode());}finally{reader.releaseLock();}
}
function record(x:unknown):Record<string,unknown>{if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid provider evidence.");return x as Record<string,unknown>;}
export async function reviewStripeRefunds(order:RefundOrder,settings:NonNullable<ReturnType<typeof refundReviewSettings>>,fetcher:typeof fetch=fetch):Promise<RefundReview>{
 if(order.currency.toLowerCase()!=="gbp"||!Number.isSafeInteger(order.total)||order.total<=0||!/^cs_(test|live)_[A-Za-z0-9]{1,200}$/.test(order.sessionId)||!order.sessionId.startsWith("cs_"+settings.mode+"_"))throw Error("Order cannot be matched safely to the configured provider mode.");
 const read=async(path:string)=>{
  const r=await fetcher("https://api.stripe.com/v1/"+path,{method:"GET",headers:{Authorization:"Bearer "+settings.key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error("Provider read unavailable.");
  return record(await boundedProviderJson(r));
 };
 const session=await read("checkout/sessions/"+encodeURIComponent(order.sessionId));
 if(session.object!=="checkout.session"||session.id!==order.sessionId||session.mode!=="payment"||session.status!=="complete"||session.payment_status!=="paid"||session.currency!=="gbp"||session.amount_total!==order.total||session.livemode!==(settings.mode==="live")||typeof session.payment_intent!=="string"||!/^pi_[A-Za-z0-9]{1,200}$/.test(session.payment_intent))throw Error("Session evidence does not match the order.");
 const intent=session.payment_intent,seen=new Set<string>();
 let cursor:string|undefined,confirmed=0,pending=0,successfulCount=0,pendingCount=0,failedCount=0,canceledCount=0;
 for(let page=0;page<5;page++){
  const query=new URLSearchParams({payment_intent:intent,limit:"100"});if(cursor)query.set("starting_after",cursor);
  const list=await read("refunds?"+query);
  if(list.object!=="list"||!Array.isArray(list.data)||list.data.length>100||typeof list.has_more!=="boolean"||(list.has_more&&!list.data.length))throw Error("Incomplete refund evidence.");
  for(const raw of list.data){
   const r=record(raw);
   if(r.object!=="refund"||typeof r.id!=="string"||!/^re_[A-Za-z0-9]{1,200}$/.test(r.id)||seen.has(r.id)||r.payment_intent!==intent||r.currency!=="gbp"||typeof r.amount!=="number"||!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>order.total)throw Error("Refund evidence does not match the order.");
   seen.add(r.id);cursor=r.id;
   if(r.status==="succeeded"){confirmed+=r.amount;successfulCount++;}
   else if(r.status==="pending"||r.status==="requires_action"){pending+=r.amount;pendingCount++;}
   else if(r.status==="failed")failedCount++;
   else if(r.status==="canceled")canceledCount++;
   else throw Error("Unknown refund status.");
   if(!Number.isSafeInteger(confirmed+pending)||confirmed+pending>order.total)throw Error("Refund amounts require reconciliation.");
  }
  if(!list.has_more)return {orderNumber:order.orderNumber,currency:"gbp",paidMinorUnits:order.total,confirmedRefundMinorUnits:confirmed,pendingMinorUnits:pending,successfulCount,pendingCount,failedCount,canceledCount,state:confirmed===order.total?"full-confirmed":confirmed>0?"partial-confirmed":"none-confirmed",observedAt:new Date().toISOString()};
 }
 throw Error("Refund pagination limit exceeded.");
}
