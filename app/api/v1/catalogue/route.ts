import {NextResponse} from "next/server";
import {authorizePartner} from "@/lib/partner-access";
import {partnerCatalogue} from "@/lib/partner-catalogue";
import {getPublishedCatalogue} from "@/db/commerce";
import {featuredProducts} from "@/lib/featured-products";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Authorization"}});
export async function GET(request:Request){
 const origin=request.headers.get("origin");
 if(origin!==null&&origin!==new URL(request.url).origin)return reply({error:"forbidden"},403);
 const limited=rateLimitResponse(request,"partner-catalogue",60,60);
 if(limited)return limited;
 const access=await authorizePartner(process.env,request.headers.get("authorization"),"catalogue:read");
 if(!access.ok)return reply({error:access.status===503?"unavailable":access.status===401?"unauthorized":"forbidden"},access.status);
 const p=new URL(request.url).searchParams;
 if([...p.keys()].some(k=>!["division","after","limit"].includes(k)||p.getAll(k).length!==1))return reply({error:"invalid_query"},400);
 const division=p.get("division"),after=p.get("after"),raw=p.get("limit")??"20";
 if(division!==null&&!access.divisions.includes(division))return reply({error:"forbidden"},403);
 if(after!==null&&!/^[A-Z0-9-]{1,120}$/.test(after)||!/^([1-9]|[1-4][0-9]|50)$/.test(raw))return reply({error:"invalid_query"},400);
 try{return reply({version:"1",...partnerCatalogue(featuredProducts,await getPublishedCatalogue({seed:false}),access.divisions,division,after,Number(raw))});}
 catch{return reply({error:"catalogue_unavailable"},503);}
}
