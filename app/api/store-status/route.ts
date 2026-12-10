import { getPublishedCatalogue } from "@/db/commerce";
import { stripeConnection } from "@/lib/stripe-connection";
import { checkoutPolicy } from "@/lib/checkout-policy";
import { deliveryPolicy,deliveryCountries } from "@/lib/delivery-policy";
import { rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
const reply = (ordersOpen: boolean, countries?: ReturnType<typeof deliveryCountries>) => Response.json({ ordersOpen, ...(countries?.length?{deliveryCountries:countries}:{}) }, { headers: { "Cache-Control": "no-store" } });
export async function GET(request: Request) {
  const limited = rateLimitResponse(request, "store-status", 60, 60);
  if (limited) return limited;
  const policy = checkoutPolicy(process.env);
  const delivery=deliveryPolicy(process.env);
  if (!policy.enabled || !policy.webhookReady || !stripeConnection() || delivery.mode==="blocked") return reply(false);
  try {
    const catalogue = await getPublishedCatalogue({ seed: false });
    return reply(catalogue.some(product => Number.isSafeInteger(product.price) && product.price >= 0 &&
      (!product.tracked || (Number.isSafeInteger(product.available) && product.available > 0))),deliveryCountries(delivery));
  } catch { return reply(false); }
}
