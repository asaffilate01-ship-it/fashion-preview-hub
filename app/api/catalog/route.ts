import { NextResponse } from "next/server";
import { getPublishedCatalogue } from "@/db/commerce";

import { recoverExpiredCheckoutStock } from "@/lib/recover-checkout-stock";
import { stripeConnection } from "@/lib/stripe-connection";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const review = new URL(request.url).searchParams.get("review") === "1";
    if (review) await recoverExpiredCheckoutStock(stripeConnection());
    const cacheControl = review
      ? "private, no-store" : "public, s-maxage=60, stale-while-revalidate=300";
    return NextResponse.json({ products: await getPublishedCatalogue({seed:false}) }, { headers: { "Cache-Control": cacheControl } });
  } catch {
    return NextResponse.json(
      { products: [], databaseReady: false, reason: "The catalogue is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
