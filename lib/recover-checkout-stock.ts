import { claimOverdueCheckoutSessions, releaseCheckoutStock } from "@/db/commerce";
import type { stripeConnection } from "@/lib/stripe-connection";

export async function recoverExpiredCheckoutStock(stripe: ReturnType<typeof stripeConnection>) {
  if (!stripe) return;
  const overdue = await claimOverdueCheckoutSessions();
  await Promise.allSettled(overdue.map(async (id) => {
    const response = await fetch(`${stripe.endpoint}/${encodeURIComponent(id)}`, {
      headers: stripe.headers, cache: "no-store", signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return;
    const session = await response.json();
    if (session.id === id && session.status === "expired" && session.payment_status === "unpaid") await releaseCheckoutStock(id);
  }));
}
