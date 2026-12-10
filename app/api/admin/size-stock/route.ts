import { NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/admin-auth";
import { convertCommerceSizeStock } from "@/db/commerce";
export const dynamic="force-dynamic";
export async function POST(request:Request){
  const user=await getAdminIdentity("inventory");
  if(!user||!user.sections.includes("products"))return NextResponse.json({message:"Inventory and product access required."},{status:403});
  const origin=request.headers.get("origin");
  const configured=process.env.SITE_URL?.trim();
  let expected=new URL(request.url).origin;
  try{if(configured)expected=new URL(configured).origin;}catch{return NextResponse.json({message:"Site origin invalid."},{status:503});}
  if(!origin||origin!==expected)return NextResponse.json({message:"Same-origin request required."},{status:403});
  if(!request.headers.get("content-type")?.includes("application/json"))return NextResponse.json({message:"JSON required."},{status:415});
  if(process.env.KALETHON_SIZE_CONVERSION_ENABLED!=="true"||process.env.CHECKOUT_ENABLED?.trim().toLowerCase()!=="false")return NextResponse.json({message:"Size conversion is disabled until maintenance is enabled and checkout is paused."},{status:503});
  try{
    const plan=await request.json();
    return NextResponse.json(await convertCommerceSizeStock(plan,user.email),{headers:{"Cache-Control":"private, no-store"}});
  }catch(error){
    return NextResponse.json({message:error instanceof Error?error.message:"Conversion could not be completed."},{status:409,headers:{"Cache-Control":"private, no-store"}});
  }
}
