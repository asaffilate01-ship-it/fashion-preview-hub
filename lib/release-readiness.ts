import type { StorefrontProduct } from "./commerce-types";
import { featuredProducts } from "@/lib/featured-products";
import { stripeConnection } from "@/lib/stripe-connection";
import { dailyAiLimit } from "@/lib/ai-admission-policy";
import { checkoutPolicy } from "@/lib/checkout-policy";
import { deliveryPolicy } from "@/lib/delivery-policy";
import { parseVerifiedSeller } from "@/lib/invoice-preparation";
import { availableConciergeProviders } from "@/lib/concierge-provider";
import { conciergeProviderLabels } from "@/lib/concierge-providers";
import { getPublishedCatalogue } from "@/db/commerce";

export type ReadinessState = "verified-read" | "configured" | "attention" | "blocked" | "optional" | "manual";
export type ReadinessCheck = { name: string; state: ReadinessState; detail: string };
const present = (value: string | undefined) => Boolean(value?.trim());
export function catalogueReadiness(products: StorefrontProduct[] | null): ReadinessCheck[] {
  if (!products) return [
    { name: "Published catalogue", state: "blocked", detail: "Read-only catalogue query failed. Verify D1 binding and applied commerce schema." },
    { name: "Design coverage", state: "blocked", detail: "Cannot verify published SKUs until the catalogue is readable." },
    { name: "Available product stock", state: "blocked", detail: "No verified stock counts are available." },
  ];
  const known = new Set(products.map(product => product.sku));
  const missing = featuredProducts.filter(design => !known.has(design.sku)).length;
  const invalid = products.filter(product => !Number.isSafeInteger(product.price) || product.price < 0 || !Number.isSafeInteger(product.available) || product.available < 0).length;
  const tracked = products.filter(product => product.tracked);
  const available = tracked.filter(product => Number.isSafeInteger(product.available) && product.available > 0).length;
  return [
    { name: "Published catalogue", state: !products.length || invalid ? "attention" : "verified-read", detail: products.length + " published product records; " + invalid + " invalid price or stock values. No data was seeded or modified." },
    { name: "Design coverage", state: missing ? "attention" : "verified-read", detail: (featuredProducts.length - missing) + " of " + featuredProducts.length + " featured design SKUs are published. Archived or intentionally unpublished designs may be absent." },
    { name: "Available product stock", state: available > 0 && !invalid ? "verified-read" : "attention", detail: available + " of " + tracked.length + " tracked product records have positive stock; " + (products.length - tracked.length) + " untracked. Counts are pooled where no verified size records exist." },
  ];
}
export async function releaseReadiness(): Promise<ReadinessCheck[]> {
  const catalogue = await getPublishedCatalogue({ seed: false }).catch(() => null);
  const stripe = stripeConnection();
  const policy = checkoutPolicy(process.env);
  const delivery=deliveryPolicy(process.env);
  const direct = process.env.STRIPE_SECRET_KEY;
  const directMode = direct?.match(/^(?:sk|rk)_(test|live)_/)?.[1];
  const stripeMode = directMode ?? (process.env.PAYMENTS_ENVIRONMENT === "sandbox" ? "sandbox" : "live connector");
  const webhook = present(process.env.STRIPE_WEBHOOK_SECRET);
  const email = present(process.env.RESEND_API_KEY) && present(process.env.ORDER_EMAIL_FROM);
  const tryOn = present(process.env.FASHN_API_KEY);
  const providers = availableConciergeProviders();
  const tryOnLimit=dailyAiLimit(process.env,"try-on"),conciergeLimit=dailyAiLimit(process.env,"concierge");
  let seller = false;
  try { parseVerifiedSeller(process.env, 0); seller = true; } catch { /* Configuration only. */ }
  const gateway = process.env.ADMIN_IDENTITY_PROVIDER || "sites";
  return [
    ...catalogueReadiness(catalogue),
    { name: "New order control", state: policy.enabled ? "manual" : "blocked", detail: policy.enabled ? "New checkout requests are not explicitly paused; Stripe, signing secret and valid catalogue checks still apply. Complete end-to-end verification." : "CHECKOUT_ENABLED explicitly pauses new checkout. Existing payment reconciliation remains available." },
    { name: "Explicit checkout activation", state: !policy.enabled ? "blocked" : process.env.CHECKOUT_ENABLED?.trim().toLowerCase() === "true" ? "configured" : "attention", detail: !policy.enabled ? "New orders are paused." : process.env.CHECKOUT_ENABLED?.trim().toLowerCase() === "true" ? "Merchant activation flag is set; live verification remains required." : "Legacy compatibility leaves checkout eligible without explicit activation. Verify production and set CHECKOUT_ENABLED deliberately before launch." },
    { name: "Stripe checkout", state: stripe ? (stripeMode === "test" || stripeMode === "sandbox" ? "attention" : "configured") : "blocked", detail: stripe ? "Connection settings detected (" + stripeMode + "). Provider credentials and payment flow have not been tested." : "No supported Stripe connection settings detected." },
    { name: "Shipping and tax settings", state: delivery.mode==="managed"?"configured":delivery.mode==="blocked"?"blocked":"attention", detail: delivery.mode==="managed"?"Delivery rate mappings for "+Object.keys(delivery.rates).length+" markets and explicit tax mode detected. Verify each GBP Stripe rate, service, tax registration and amount before activation.":delivery.mode==="blocked"?"Managed delivery settings are incomplete or invalid; new checkout is blocked.":"Legacy delivery-country selection is active; no managed shipping rate map. Confirm shipping charges and tax treatment before public launch." },
    { name: "Stripe webhook", state: webhook ? "configured" : "blocked", detail: webhook ? "Signing secret present. Webhook registration, signature handling and live order reconciliation require testing." : "Signing secret not configured. Verify before taking payments." },
    { name: "Order email", state: email ? "configured" : "attention", detail: email ? "Resend and sender settings present. Delivery and sender verification remain untested." : "Resend API key or order sender missing." },
    { name: "Virtual try-on", state: tryOn && tryOnLimit !== null ? "configured" : tryOn ? "attention" : "optional", detail: tryOn && tryOnLimit !== null ? "Provider settings and daily request ceiling present. Verify the D1 admission migration and provider before accepting previews." : tryOn ? "Provider key present but new previews require explicit activation and a daily request ceiling." : "FASHN key not configured. Editorial browsing remains independent." },
    { name: "Staff AI pilot", state: providers.length ? conciergeLimit===null?"attention":"configured" : "optional", detail: providers.length ? providers.map(provider => conciergeProviderLabels[provider]).join(", ") + (conciergeLimit===null?" settings present; daily request ceiling missing. Paid interpretation remains unavailable.":" settings and daily ceiling present. Verify D1 migration, gateway and provider budgets before use.") : "No enabled and configured model provider. Local interpretation remains available." },
    { name: "Seller details", state: seller ? "configured" : "attention", detail: seller ? "Seller identity configuration passes the internal worksheet checks (excluding VAT-specific validation). Legal and tax review remains necessary." : "Seller identity configuration not verified or incomplete." },
    { name: "Identity gateway", state: gateway === "sites" || gateway === "cloudflare-access" ? "manual" : "blocked", detail: "Verify the configured gateway strips spoofed identity headers and protects direct origin access. An authenticated page request does not prove the gateway is secure." },
    { name: "Size-level inventory", state: "manual", detail: "Size-specific reservations are implemented for converted products. Legacy products remain pooled; verify physical counts and drain provider sessions before any conversion." },
    { name: "End-to-end release", state: "manual", detail: "Verify main deployment, mobile/tablet/desktop journeys, a test checkout, signed webhook, email, fulfilment, refund, shipping and tax settings. Configuration is not live verification." },
  ];
}
