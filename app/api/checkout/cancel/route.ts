import { NextResponse } from "next/server";
import { releaseCheckoutStock } from "@/db/commerce";
import { stripeConnection } from "@/lib/stripe-connection";
import { rateLimitResponse } from "@/lib/rate-limit";

function reply(state: string, status = 200) {
  return NextResponse.json({ state }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const limited = rateLimitResponse(request, "checkout-cancel", 20, 60);
  if (limited) return limited;
  const body = await request.json().catch(() => null);
  if (typeof body?.sessionId !== "string" || !/^cs_(live|test)_[a-zA-Z0-9]{8,200}$/.test(body.sessionId) ||
      typeof body.token !== "string" || !/^[a-f0-9-]{36}$/.test(body.token)) return reply("invalid", 400);

  const stripe = stripeConnection();
  if (!stripe) return reply("unavailable", 503);
  const url = `${stripe.endpoint}/${body.sessionId}`;
  const options = { headers: stripe.headers, cache: "no-store" as const };
  const retrieve = () => fetch(url, { ...options, signal: AbortSignal.timeout(5000) });
  try {
    let response = await retrieve();
    if (!response.ok) return reply("unavailable", 502);
    let session = await response.json();
    if (session.id !== body.sessionId || session.metadata?.cancel_token !== body.token) return reply("invalid", 403);
    if (session.status === "open") {
      response = await fetch(`${url}/expire`, { ...options, method: "POST", signal: AbortSignal.timeout(5000) });
      // Payment or another cancellation may have finished while Stripe was handling this request.
      if (!response.ok) response = await retrieve();
      if (!response.ok) return reply("unavailable", 502);
      session = await response.json();
    }
    if (session.id !== body.sessionId) return reply("unavailable", 502);
    if (session.status === "complete") return reply("complete");
    if (session.status !== "expired" || session.payment_status !== "unpaid") return reply("unavailable", 503);
    await releaseCheckoutStock(body.sessionId);
    return reply("cancelled");
  } catch {
    return reply("unavailable", 503);
  }
}
