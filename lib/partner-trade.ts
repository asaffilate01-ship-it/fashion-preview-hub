// Closed, non-personal request contract. The partner keeps its own customer records.
import type {KalethonDepartment} from "./kalethon-departments";
export const tradeConsentVersion="partner-trade-v1";
export const tradePath="/api/v1/trade-requests";
export const tradeDecisions=["follow-up","declined"] as const;
export type TradeDecision=(typeof tradeDecisions)[number];
export type TradeStatus="received"|TradeDecision;
export type TradeRequest={externalId:string;department:string;category:string;product:string;quantity:number;decoration:"undecided"|"none"|"embroidery"|"sublimation"|"debossing"|"print";consentVersion:string;authorised:true};
export type TradeRow={id:string;partnerId:string;division:string;request:TradeRequest;status:TradeStatus;receivedAt:string;reviewedAt:string|null;reviewedBy:string|null;reviewNote:string|null};
const opaque=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const validTradeId=(v:unknown):v is string=>typeof v==="string"&&opaque.test(v);
export function parseTradeRequest(input:unknown,departments:readonly KalethonDepartment[]):TradeRequest{
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Invalid request");
 const x=input as Record<string,unknown>;
 if(Object.keys(x).sort().join(",")!=="authorised,category,consentVersion,decoration,department,externalId,product,quantity"||!validTradeId(x.externalId)||x.authorised!==true||x.consentVersion!==tradeConsentVersion||typeof x.quantity!=="number"||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>10000||!["undecided","none","embroidery","sublimation","debossing","print"].includes(String(x.decoration))||typeof x.decoration!=="string")throw Error("Invalid request");
 const dept=departments.find(d=>d.slug===x.department),category=dept?.categories.find(c=>c.title===x.category);
 if(!dept||!category||typeof x.product!=="string"||!category.products.includes(x.product)||category.title==="Team services")throw Error("Choose a valid product");
 return {externalId:x.externalId,department:dept.slug,category:category.title,product:x.product,quantity:x.quantity,decoration:x.decoration as TradeRequest["decoration"],consentVersion:tradeConsentVersion,authorised:true};
}
export function tradeEnabled(env:Record<string,string|undefined>){return env.KALETHON_PARTNER_API_ENABLED==="true"&&env.KALETHON_PARTNER_TRADE_ENABLED==="true";}
export function tradeDailyLimit(env:Record<string,string|undefined>){
 const v=env.KALETHON_PARTNER_TRADE_DAILY_LIMIT??"";
 return /^[1-9][0-9]{0,2}$/.test(v)&&Number(v)<=100?Number(v):null;
}
export async function tradeSignature(token:string,timestamp:string,raw:string){
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",encoder.encode(token),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const data=await crypto.subtle.sign("HMAC",key,encoder.encode("kalethon-trade-v1\nPOST\n"+tradePath+"\n"+timestamp+"\n"+raw));
 return Array.from(new Uint8Array(data),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function verifyTradeSignature(header:string|null,timestamp:string|null,signature:string|null,raw:string,now:number){
 const m=/^Bearer ([a-z][a-z0-9-]{2,47}\.[A-Za-z0-9_-]{43,128})$/.exec(header??"");
 if(!m||!timestamp||!/^\d{10}$/.test(timestamp)||Math.abs(Math.floor(now/1000)-Number(timestamp))>300||!signature||!/^v1=[a-f0-9]{64}$/.test(signature))return false;
 const actual=await tradeSignature(m[1],timestamp,raw),provided=signature.slice(3);
 let diff=0;for(let j=0;j<64;j++)diff|=actual.charCodeAt(j)^provided.charCodeAt(j);
 return diff===0;
}
export function partnerTradeStatus(r:TradeRow){return {version:"1",externalId:r.request.externalId,status:r.status,receivedAt:r.receivedAt,reviewedAt:r.reviewedAt,notice:"Enquiry only; no quote, order, reservation or payment."};}
export function parseTradeReview(x:unknown){
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid review");
 const v=x as Record<string,unknown>;
 if(Object.keys(v).sort().join(",")!=="decision,id,note"||!validTradeId(v.id)||!tradeDecisions.includes(v.decision as TradeDecision)||typeof v.note!=="string"||v.note.trim().length<15||v.note.trim().length>300||/[\x00-\x1f]/.test(v.note))throw Error("Invalid review");
 return {id:v.id,decision:v.decision as TradeDecision,note:v.note.trim()};
}
