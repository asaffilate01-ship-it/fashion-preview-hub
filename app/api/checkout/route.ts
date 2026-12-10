import { NextResponse } from "next/server";
import {
  customProductCatalog,
  storeBranding,
  storeColours,
  storeFinishes,
  storeFits,
  storeSleeves,
  type BagItem,
  type CustomProductId,
} from "@/lib/store";
import { recoverExpiredCheckoutStock } from "@/lib/recover-checkout-stock";
import { stripeConnection } from "@/lib/stripe-connection";
import { checkoutPolicy } from "@/lib/checkout-policy";
import { deliveryPolicy,applyDeliveryPolicy } from "@/lib/delivery-policy";
import { getCommerceProductForCheckout, reserveCheckoutStock } from "@/db/commerce";
import { featuredProducts } from "@/lib/featured-products";
import { rateLimitResponse } from "@/lib/rate-limit";

const sizes = /^(XS|S|M|L|XL|2XL|3XL|UK (6|8|10|12|14|16|18|20|22|24)|(28|30|32|34|36|38|40|42|44)[SRL])$/;
const colours = new Set<string>(storeColours);
const sleeves = new Set<string>(storeSleeves);
const brandingOptions = new Set<string>(storeBranding);
const fits = new Set<string>(storeFits);
const finishes = new Set<string>(storeFinishes);

function storefrontOrigin(request: Request) {
  const configured = process.env.SITE_URL?.trim();
  if (configured) {
    const url = new URL(configured);
    if (url.protocol !== "https:" && url.hostname !== "localhost") throw new Error("SITE_URL must use HTTPS");
    return url.origin;
  }
  const requestUrl = new URL(request.url);
  return requestUrl.hostname === "localhost" ? requestUrl.origin : "https://kalethon.com";
}

function validItem(value: unknown): value is BagItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<BagItem>;
  return Boolean(
    typeof item.productId === "string" && item.productId.length > 0 && item.productId.length <= 100 &&
    (item.sku === undefined || (typeof item.sku === "string" && item.sku.length <= 100)) &&
    colours.has(String(item.bodyColour)) && colours.has(String(item.collarColour)) && colours.has(String(item.cuffColour)) &&
    sleeves.has(String(item.sleeve)) && brandingOptions.has(String(item.branding)) && fits.has(String(item.fit)) && finishes.has(String(item.finish)) &&
    typeof item.size === "string" && sizes.test(item.size) &&
    Number.isInteger(item.quantity) && Number(item.quantity) >= 1 && Number(item.quantity) <= 5
  );
}

type ResolvedProduct = { name: string; image: string; amount: number; sku: string; available: number; tracked: boolean; inventorySku?:string };

async function resolveProduct(item: BagItem): Promise<ResolvedProduct | null> {
  // Checkout must not fall back to static pricing or accept archived/unpublished products.
  if (!item.sku) return null;
  try {
    const managed = await getCommerceProductForCheckout(item.sku, item.size);
    if (!managed || (item.sku !== managed.id && item.sku !== managed.sku)) return null;
    const featured = featuredProducts.find((product) => product.sku === managed.sku);
    if (featured && (
      item.productId !== featured.productId ||
      item.bodyColour !== featured.colour ||
      item.collarColour !== featured.collar ||
      item.cuffColour !== featured.cuff ||
      item.sleeve !== featured.sleeve ||
      item.branding !== featured.branding ||
      item.finish !== featured.finish ||
      item.fit !== "Regular" ||
      !featured.sizes.includes(item.size)
    )) return null;
    if (!Number.isSafeInteger(Number(managed.price)) || Number(managed.price) < 0) return null;
    if (Boolean(managed.tracked) && (!Number.isSafeInteger(Number(managed.available)) || Number(managed.available) < item.quantity)) return null;
    return {
      name: managed.name,
      image: managed.image,
      amount: Number(managed.price),
      sku: managed.sku,
      available: Number(managed.available),
      tracked: Boolean(managed.tracked),
      inventorySku: managed.inventorySku,
    };
  } catch {
    // A missing commerce database is not a reason to take a payment.
    return null;
  }
}

function singleItem(body: Record<string, unknown>): BagItem {
  const productId = body.productId as CustomProductId;
  const product = customProductCatalog[productId];
  return {
    id: "buy-now", productId, name: product?.name ?? "KALËTHON garment", image: product?.image ?? "", quantity: 1,
    bodyColour: body.bodyColour as BagItem["bodyColour"], collarColour: body.collarColour as BagItem["collarColour"], cuffColour: body.cuffColour as BagItem["cuffColour"],
    sleeve: body.sleeve as BagItem["sleeve"], branding: body.branding as BagItem["branding"], fit: body.fit as BagItem["fit"],
    finish: (body.finish ?? "Clean") as BagItem["finish"], size: String(body.size ?? ""),
  };
}

export async function POST(request: Request) {
  const limited = rateLimitResponse(request, "checkout", 12, 60, "Too many checkout attempts. Please wait a moment and try again.");
  if (limited) return limited;

  const stripe = stripeConnection();
  const policy = checkoutPolicy(process.env);
  const delivery=deliveryPolicy(process.env);
  if (!policy.enabled) return NextResponse.json({ code: "ordering_paused", message: "Online ordering is paused. Your selection remains in your bag." }, { status: 503 });
  if (!stripe || !policy.webhookReady) return NextResponse.json({ code: "not_configured", message: "Secure checkout is temporarily unavailable while the live payment connection is completed." }, { status: 503 });
  try {
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") return NextResponse.json({ message: "Invalid order." }, { status: 400 });
    if(delivery.mode==="blocked")return NextResponse.json({message:"Delivery configuration is unavailable."},{status:503});
    const deliveryFields=new URLSearchParams();
    if(!applyDeliveryPolicy(deliveryFields,delivery,body.deliveryCountry))return NextResponse.json({message:"Select an available delivery country before checkout."},{status:400});
    const submittedItems = Array.isArray(body.items) ? body.items : [singleItem(body)];
    if (body.termsAccepted !== true || typeof body.marketingConsent !== "boolean" || submittedItems.length < 1 || submittedItems.length > 12 || !submittedItems.every(validItem)) {
      return NextResponse.json({ message: "The bag or garment specification was not valid." }, { status: 400 });
    }
    const items = submittedItems as BagItem[];
    await recoverExpiredCheckoutStock(stripe);
    const resolvedProducts = await Promise.all(items.map(resolveProduct));
    if (resolvedProducts.some((product) => !product)) return NextResponse.json({ message: "A product or selected colourway is not available. Please refresh your bag before checkout." }, { status: 409 });
    if (items.some((item, index) => item.unitAmount !== undefined && item.unitAmount !== resolvedProducts[index]!.amount)) {
      return NextResponse.json({ message: "A price has changed. Review the updated bag before continuing." }, { status: 409 });
    }
    // Inventory belongs to the managed product, not each separate basket line.
    // Combine line quantities so splitting the same SKU cannot bypass the stock check.
    const requested = new Map<string, {sku:string;inventorySku?:string;quantity:number;available:number;tracked:boolean;price:number}>();
    for (let index = 0; index < items.length; index += 1) {
      const product = resolvedProducts[index]!;
      const key=product.inventorySku?"variant:"+product.inventorySku:product.sku;
      const existing = requested.get(key);
      requested.set(key, {sku:product.sku,inventorySku:product.inventorySku, quantity: (existing?.quantity ?? 0) + items[index].quantity, available: product.available, tracked: product.tracked, price: product.amount });
    }
    if ([...requested.values()].some((item) => item.tracked && item.quantity > item.available)) {
      return NextResponse.json({ message: "There is not enough stock for the quantities in your bag. Please reduce the quantity." }, { status: 409 });
    }
    const holds = Array.from(requested.values()).filter((line) => line.tracked);
    const origin = storefrontOrigin(request);
    const form = new URLSearchParams();
    form.set("mode", "payment");
    const expiresAt = Math.floor(Date.now() / 1000) + 31 * 60;
    if (holds.length) form.set("expires_at", String(expiresAt));
    form.set("success_url", `${origin}/bag?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
    const cancelToken = crypto.randomUUID();
    form.set("metadata[cancel_token]", cancelToken);
    form.set("cancel_url", `${origin}/bag?checkout=cancelled&token=${cancelToken}`);
    form.set("submit_type", "pay");
    form.set("customer_creation", "always");
    form.set("billing_address_collection", "required");
    form.set("phone_number_collection[enabled]", "true");
    form.set("allow_promotion_codes", "true");
    form.set("consent_collection[terms_of_service]", "required");
    deliveryFields.forEach((value,key)=>form.set(key,value));
    items.forEach((item, index) => {
      const product = resolvedProducts[index]!;
      const description = `${item.bodyColour} / ${item.finish} / ${item.sleeve} / ${item.fit} fit / ${item.branding} / ${item.size}`;
      form.set(`line_items[${index}][quantity]`, String(item.quantity));
      form.set(`line_items[${index}][price_data][currency]`, "gbp");
      form.set(`line_items[${index}][price_data][unit_amount]`, String(product.amount));
      if(delivery.mode==="managed"&&delivery.tax!=="manual")form.set(`line_items[${index}][price_data][tax_behavior]`,delivery.tax==="automatic-inclusive"?"inclusive":"exclusive");
      form.set(`line_items[${index}][price_data][product_data][name]`, `KALËTHON ${product.name}`);
      form.set(`line_items[${index}][price_data][product_data][description]`, description);
      form.set(`line_items[${index}][price_data][product_data][images][0]`, `${origin}${product.image}`);
      form.set(`line_items[${index}][price_data][product_data][metadata][specification]`, description);
      form.set(`line_items[${index}][price_data][product_data][metadata][product_id]`, item.productId);
      form.set(`line_items[${index}][price_data][product_data][metadata][sku]`, product.sku);
      if(product.inventorySku)form.set(`line_items[${index}][price_data][product_data][metadata][inventory_sku]`,product.inventorySku);
    });
    form.set("metadata[item_count]", String(items.reduce((total, item) => total + item.quantity, 0)));
    form.set("metadata[site_terms_accepted]", "true");
    form.set("metadata[marketing_consent]", body.marketingConsent ? "yes" : "no");
    form.set("metadata[consent_recorded_at]", new Date().toISOString());
    form.set("payment_intent_data[description]", `KALËTHON order · ${items.reduce((total, item) => total + item.quantity, 0)} garment(s)`);
    form.set("payment_intent_data[metadata][order_source]", "kalethon.com");
    const stripeResponse = await fetch(stripe.endpoint, { method: "POST", headers: { ...stripe.headers, "Content-Type": "application/x-www-form-urlencoded" }, body: form });
    const data = await stripeResponse.json().catch(() => ({}));
    if (!stripeResponse.ok || typeof data.url !== "string" || typeof data.id !== "string") return NextResponse.json({ message: "Secure checkout could not start. Please try again." }, { status: 502 });
    try {
      await reserveCheckoutStock(data.id, expiresAt, holds);
    } catch (error) {
      // The session URL has not been sent to the shopper. Close it when possible.
      await fetch(`${stripe.endpoint}/${encodeURIComponent(data.id)}/expire`, { method: "POST", headers: stripe.headers }).catch(() => undefined);
      if (error instanceof Error && error.message.includes("checkout_stock_available")) {
        return NextResponse.json({ message: "Stock or pricing changed during checkout. Please review your bag." }, { status: 409 });
      }
      return NextResponse.json({ message: "Unable to reserve your pieces. Please try again." }, { status: 503 });
    }
    return NextResponse.json({ url: data.url, sessionId: data.id, cancelToken });
  } catch {
    return NextResponse.json({ message: "Secure checkout is temporarily unavailable." }, { status: 503 });
  }
}
