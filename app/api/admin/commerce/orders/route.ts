import { NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/admin-auth";
import { findOrders } from "@/db/commerce";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const user = await getAdminIdentity();
  if (!user) return NextResponse.json({}, { status: 401, headers });
  if (!user.sections.includes("orders")) return NextResponse.json({}, { status: 403, headers });
  const body = await request.json().catch(() => null);
  if (typeof body?.search !== "string" || body.search.length > 160 ||
      !["", "unfulfilled", "processing", "packed", "shipped", "delivered", "returned"].includes(body.fulfilment)) {
    return NextResponse.json({}, { status: 400, headers });
  }
  const cursor = body.cursor;
  if (cursor !== null && (typeof cursor?.id !== "string" || !cursor.id || cursor.id.length > 100 ||
      typeof cursor.createdAt !== "string" || !cursor.createdAt || cursor.createdAt.length > 64)) {
    return NextResponse.json({}, { status: 400, headers });
  }
  try {
    return NextResponse.json(await findOrders(body.search.trim(), body.fulfilment, cursor), { headers });
  } catch {
    return NextResponse.json({}, { status: 503, headers });
  }
}
