import { NextResponse } from "next/server";
import { getPublishedCatalogue } from "@/db/commerce";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const cacheControl = new URL(request.url).searchParams.get("review") === "1"
      ? "private, no-store" : "public, s-maxage=60, stale-while-revalidate=300";
    return NextResponse.json({ products: await getPublishedCatalogue() }, { headers: { "Cache-Control": cacheControl } });
  } catch {
    return NextResponse.json(
      { products: [], databaseReady: false, reason: "The catalogue is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
