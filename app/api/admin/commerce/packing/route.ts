import { NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/admin-auth";
import { getOrderPackingDetails } from "@/db/commerce";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const user = await getAdminIdentity();
  if (!user) return NextResponse.json({}, { status: 401, headers });
  if (!user.sections.includes("orders")) return NextResponse.json({}, { status: 403, headers });
  const id = new URL(request.url).searchParams.get("id");
  if (!id || id.length > 100) return NextResponse.json({}, { status: 400, headers });
  try {
    const details = await getOrderPackingDetails(id);
    return NextResponse.json(details ?? {}, { status: details ? 200 : 404, headers });
  } catch {
    return NextResponse.json({}, { status: 503, headers });
  }
}
