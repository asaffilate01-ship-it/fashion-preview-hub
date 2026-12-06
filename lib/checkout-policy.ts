/** Preserve existing configured stores while allowing an explicit operational pause.
 * Every new payment requires the signed webhook. Existing payment reconciliation is not gated.
 */
export function checkoutPolicy(settings: Record<string,string|undefined>) {
  const flag = settings.CHECKOUT_ENABLED;
  return {
    enabled: flag === undefined || flag.trim().toLowerCase() === "true",
    webhookReady: Boolean(settings.STRIPE_WEBHOOK_SECRET?.trim()),
  };
}
