import { NextResponse } from "next/server";
import { paidOrderReference } from "@/db/commerce";
import { stripeConnection } from "@/lib/stripe-connection";
import { rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = rateLimitResponse(request, "checkout-confirmation", 20, 60);
  if (limited) return limited;
  const sessionId = new URL(request.url).searchParams.get("session_id") ?? "";
  if (!/^cs_(?:live|test)_[a-zA-Z0-9]{8,200}$/.test(sessionId)) {
    return NextResponse.json({ verified: false, message: "Invalid checkout session." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const stripe = stripeConnection();
  if (!stripe) return NextResponse.json({ verified: false, message: "Payment verification is unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  try {
    const response = await fetch(`${stripe.endpoint}/${encodeURIComponent(sessionId)}?expand[]=payment_intent`, {
      headers: stripe.headers,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Stripe session could not be verified.");
    const session = await response.json() as { id?: string; payment_status?: string; status?: string; payment_intent?: { status?: string } | null };
    if (session.id !== sessionId) throw new Error("Unexpected Stripe session");
    const verified = (session.payment_status === "paid" || session.payment_status === "no_payment_required") && session.status === "complete";
    const intent = session.payment_intent?.status;
    const unsuccessful = session.payment_status === "unpaid" && (
      session.status === "expired" || (session.status === "complete" && (intent === "canceled" || intent === "requires_payment_method"))
    );
    // Payment can be verified before the order webhook has committed.
    const orderNumber = verified ? await paidOrderReference(sessionId).catch(() => null) : null;
    return NextResponse.json({ verified, ...(orderNumber ? { orderNumber } : {}), state: verified ? "paid" : unsuccessful ? "unsuccessful" : "pending" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ verified: false, message: "Payment verification is temporarily unavailable." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
