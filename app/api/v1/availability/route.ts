import {NextResponse} from "next/server";
import {authorizePartner} from "@/lib/partner-access";
import {partnerAvailability} from "@/lib/partner-catalogue";
import {getPublishedCatalogue} from "@/db/commerce";
import {featuredProducts} from "@/lib/featured-products";
import {rateLimitResponse} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Authorization"}});
export async function GET(request:Request){
 const origin=request.headers.get("origin");
 if(origin!==null&&origin!==new URL(request.url).origin)return reply({error:"forbidden"},403);
 const limited=rateLimitResponse(request,"partner-availability",60,60);
 if(limited)return limited;
 const access=await authorizePartner(process.env,request.headers.get("authorization"),"availability:read");
 if(!access.ok)return reply({error:access.status===503?"unavailable":access.status===401?"unauthorized":"forbidden"},access.status);
 const p=new URL(request.url).searchParams,sku=p.get("sku");
 if([...p.keys()].some(k=>k!=="sku")||p.getAll("sku").length!==1||!sku||!/^[A-Z0-9-]{1,120}$/.test(sku))return reply({error:"invalid_query"},400);
 try{
 const item=partnerAvailability(featuredProducts,await getPublishedCatalogue({seed:false}),access.divisions,sku);
 return item?reply({version:"1",...item,notice:"Availability is a snapshot, not a reservation."}):reply({error:"not_found"},404);
 }catch{return reply({error:"catalogue_unavailable"},503);}
}
