// Scoped partner API. Credentials are high-entropy bearer tokens; configuration stores SHA-256 digests only.
import { divisions } from "./kalethon-divisions";
export const partnerScopes=["catalogue:read","availability:read","trade:request"] as const;
export type PartnerScope=(typeof partnerScopes)[number];
type Partner={id:string;digest:string;scopes:PartnerScope[];divisions:string[]};
export type PartnerAccess={ok:true;clientId:string;divisions:readonly string[]}|{ok:false;status:401|403|503};
const idPattern=/^[a-z][a-z0-9-]{2,47}$/;
const tokenPattern=/^Bearer ([a-z][a-z0-9-]{2,47})\.([A-Za-z0-9_-]{43,128})$/;
const knownDivisions=new Set<string>(divisions.map(d=>d.id));
export function parsePartnerConfiguration(raw:string|undefined):Partner[]|null{
 if(!raw||raw.length>32000)return null;
 let data:unknown;
 try{data=JSON.parse(raw);}catch{return null;}
 if(!Array.isArray(data)||data.length<1||data.length>50)return null;
 const records:Partner[]=[];
 const ids=new Set<string>(),digests=new Set<string>();
 for(const item of data){
  if(!item||typeof item!=="object"||Array.isArray(item))return null;
  const x=item as Record<string,unknown>;
  if(Object.keys(x).sort().join(",")!=="digest,divisions,id,scopes")return null;
  if(typeof x.id!=="string"||!idPattern.test(x.id)||ids.has(x.id)||typeof x.digest!=="string"||!(/^[a-f0-9]{64}$/).test(x.digest)||digests.has(x.digest))return null;
  if(!Array.isArray(x.scopes)||!x.scopes.length||x.scopes.length>partnerScopes.length||new Set(x.scopes).size!==x.scopes.length||x.scopes.some(s=>!(partnerScopes as readonly unknown[]).includes(s)))return null;
  if(!Array.isArray(x.divisions)||!x.divisions.length||x.divisions.length>knownDivisions.size||new Set(x.divisions).size!==x.divisions.length||x.divisions.some(d=>typeof d!=="string"||!knownDivisions.has(d)))return null;
  ids.add(x.id);digests.add(x.digest);
  records.push({id:x.id,digest:x.digest,scopes:x.scopes as PartnerScope[],divisions:x.divisions as string[]});
 }
 return records;
}
export async function tokenDigest(secret:string){
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
function sameDigest(a:string,b:string){
 let diff=0;
 for(let i=0;i<64;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
 return diff===0;
}
export async function authorizePartner(env:Record<string,string|undefined>,header:string|null,scope:PartnerScope):Promise<PartnerAccess>{
 if(env.KALETHON_PARTNER_API_ENABLED!=="true")return {ok:false,status:503};
 const clients=parsePartnerConfiguration(env.KALETHON_PARTNER_CLIENTS);
 if(!clients)return {ok:false,status:503};
 const match=tokenPattern.exec(header??"");
 if(!match)return {ok:false,status:401};
 const actual=await tokenDigest(match[2]);
 const client=clients.find(x=>x.id===match[1]);
 // A fixed length dummy digest keeps comparison work bounded for an unknown ID.
 const valid=sameDigest(actual,client?.digest??"0".repeat(64));
 if(!client||!valid)return {ok:false,status:401};
 if(!client.scopes.includes(scope))return {ok:false,status:403};
 return {ok:true,clientId:client.id,divisions:client.divisions};
}
