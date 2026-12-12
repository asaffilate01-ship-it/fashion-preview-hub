import { NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/admin-auth";
import { adjustCommerceInventory, archiveCommerceProduct, getCommerceOverview, resolveInventoryHold, saveCommerceProduct, updateCommerceOrder, updateCommerceQuestion } from "@/db/commerce";
import type { CommerceProduct } from "@/lib/commerce-types";

import type { AdminSection } from "@/lib/staff-permissions";

export const dynamic = "force-dynamic";

const actionSections = new Map<string, AdminSection>([
  ["save_product", "products"], ["archive_product", "products"],
  ["adjust_stock", "inventory"], ["update_order", "orders"], ["resolve_inventory_hold","orders"], ["update_question", "questions"],
]);

export async function GET() {
  const user = await getAdminIdentity();
  if (!user) return NextResponse.json({ message: "Administrator access is required." }, { status: 401 });
  try {
    return NextResponse.json(await getCommerceOverview(user.sections), { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ message: "Commerce data is unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const user = await getAdminIdentity();
  if (!user) return NextResponse.json({ message: "Administrator access is required." }, { status: 401 });
  if (!request.headers.get("content-type")?.includes("application/json")) return NextResponse.json({ message: "JSON is required." }, { status: 415 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const action = String(body.action ?? "");
    const section = actionSections.get(action);
    if (!section) return NextResponse.json({ message: "Unknown commerce action." }, { status: 400 });
    if (!user.sections.includes(section)) return NextResponse.json({ message: "You do not have permission for this action." }, { status: 403 });
    let expectedOrigin=new URL(request.url).origin;
    try{if(process.env.SITE_URL?.trim())expectedOrigin=new URL(process.env.SITE_URL.trim()).origin;}catch{return NextResponse.json({message:"Invalid site configuration."},{status:503});}
    if(request.headers.get("origin")!==expectedOrigin)return NextResponse.json({message:"Same-origin request required."},{status:403});
    if (action === "save_product") await saveCommerceProduct((body.product ?? {}) as Partial<CommerceProduct>);
    else if (action === "archive_product") await archiveCommerceProduct(String(body.id ?? ""));
    else if (action === "adjust_stock") await adjustCommerceInventory(String(body.id ?? ""), Number(body.quantity), String(body.note ?? "Manual adjustment"));
    else if (action === "update_order") {
      if (typeof body.revision !== "string") return NextResponse.json({ message: "Refresh your dashboard before editing this order." }, { status: 409 });
      const saved = await updateCommerceOrder(String(body.id ?? ""), String(body.field ?? ""), String(body.previous ?? ""), String(body.value ?? ""), body.revision, user.email);
      if (!saved) return NextResponse.json({ message: "Order change blocked: refresh, check inventory holds and verify the payment status." }, { status: 409 });
    } else if(action==="resolve_inventory_hold"){
      if(!user.sections.includes("overview")||!user.sections.includes("inventory"))return NextResponse.json({message:"Inventory supervisor access required."},{status:403});
      if(body.confirmed!==true)return NextResponse.json({message:"Confirm the physical stock and evidence review."},{status:400});
      if(!await resolveInventoryHold(String(body.id??""),String(body.revision??""),String(body.evidence??""),user.email))return NextResponse.json({message:"Inventory hold changed. Refresh before reviewing."},{status:409});
    } else if (action === "update_question") await updateCommerceQuestion(String(body.id ?? ""), String(body.status ?? ""), String(body.priority ?? ""));
    else return NextResponse.json({ message: "Unknown commerce action." }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message=error instanceof Error?error.message:"";
    const safe=/^(Invalid |Product changed|Product no longer|New or archived|Existing SKU|Use an approved|Published products|Stock adjustment|Stock could not|Question status|Enter an inventory)/.test(message);
    return NextResponse.json({ message: safe?message:"The change could not be saved. Verify the data and database connection." }, { status: message.startsWith("Product changed")?409:400 });
  }
}
