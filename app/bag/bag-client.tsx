"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useBag } from "@/components/bag-provider";
import GarmentColourPreview from "@/components/garment-colour-preview";
import { livePreviewAssets } from "@/lib/garment-preview";
import { formatGBP } from "@/lib/store";

import { reviewBag } from "@/lib/bag-review";
import type { StorefrontProduct } from "@/lib/commerce-types";

export default function BagClient() {
  const { items, ready, removeItem, setQuantity, clear, removePurchased } = useBag();
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [checkoutNotice, setCheckoutNotice] = useState("");
  const [cancelUnconfirmed, setCancelUnconfirmed] = useState(false);
  const [paymentPending, setPaymentPending] = useState(false);
  const [paymentAttempt, setPaymentAttempt] = useState(0);
  const [paid, setPaid] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [catalogue, setCatalogue] = useState<StorefrontProduct[] | null>(null);
  const [catalogueError, setCatalogueError] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState<boolean|null>(null);
  const [deliveryCountries,setDeliveryCountries]=useState<{code:string;label:string}[]>([]);
  const [deliveryCountry,setDeliveryCountry]=useState("");
  const [attempt, setAttempt] = useState(0);
  const hasItems = items.length > 0;
  const lines = reviewBag(items, catalogue ?? []);
  const canCheckout = ordersOpen === true && Boolean(catalogue) && hasItems && lines.every((line) => !line.problem) && items.length <= 12 && (!deliveryCountries.length||deliveryCountries.some(country=>country.code===deliveryCountry));
  const subtotal = catalogue && lines.every((line) => line.product)
    ? lines.reduce((sum, line) => sum + line.product!.price * line.item.quantity, 0) : null;
  const refresh = () => {
    setCatalogue(null);
    setCatalogueError(false);
    setOrdersOpen(null);
    setDeliveryCountries([]);setDeliveryCountry("");
    setTermsAccepted(false);
    setAttempt((value) => value + 1);
  };

  useEffect(() => {
    if (!ready || !hasItems || verifying) return;
    const controller = new AbortController();
    fetch("/api/store-status", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) {setOrdersOpen(data.ordersOpen === true);setDeliveryCountries(Array.isArray(data.deliveryCountries)?data.deliveryCountries:[]);}
      }).catch(() => { if (!controller.signal.aborted) setOrdersOpen(false); });
    fetch("/api/catalog?review=1", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.products)) throw new Error();
        if (!controller.signal.aborted) setCatalogue(data.products);
      }).catch(() => { if (!controller.signal.aborted) setCatalogueError(true); });
    return () => controller.abort();
  }, [ready, hasItems, attempt, verifying]);

  useEffect(() => {
    if (!ready) return;
    let controller: AbortController | undefined;
    // Schedule state transitions in an external callback so effect setup remains pure.
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      let status = params.get("checkout");
      let sessionId = params.get("session_id");
      const pendingKey = "kalethon-pending-payment";
      if (!status) {
        try { sessionId = sessionStorage.getItem(pendingKey); } catch { /* The return URL still works without storage. */ }
        if (sessionId) status = "success";
      }
      if (status !== "success" && status !== "cancelled") setVerifying(false);
      if (status === "cancelled") {
        const token = params.get("token");
        const key = `kalethon-cancel-${token}`;
        let sessionId: string | null = null;
        try { if (token) sessionId = sessionStorage.getItem(key); } catch { /* Tab storage may be unavailable. */ }
        if (!sessionId) {
          setCheckoutNotice("Your pieces are still in the bag. Any reserved stock becomes available when the checkout expires.");
          setVerifying(false);
          window.history.replaceState({}, "", "/bag");
          return;
        }
        controller = new AbortController();
        setCheckoutNotice("Closing checkout and refreshing availability…");
        fetch("/api/checkout/cancel", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({ sessionId, token }),
        }).then(async (response) => {
          if (!response.ok) throw new Error();
          const { state } = await response.json();
          if (controller?.signal.aborted) return;
          if (state === "complete") {
            window.location.replace(`/bag?checkout=success&session_id=${encodeURIComponent(sessionId)}`);
            return;
          }
          if (state !== "cancelled") throw new Error();
          try {
            sessionStorage.removeItem(key);
            sessionStorage.removeItem(`kalethon-checkout-${sessionId}`);
          } catch { /* The server has already closed checkout. */ }
          window.history.replaceState({}, "", "/bag");
          setCheckoutNotice("Checkout cancelled. Your pieces are still in the bag and any reserved stock has been released.");
          setVerifying(false);
        }).catch(() => {
          if (controller?.signal.aborted) return;
          setCancelUnconfirmed(true);
          setCheckoutNotice("We could not confirm cancellation. Refresh this page to try again. Your pieces are still in the bag.");
          setVerifying(false);
        });
        return;
      }
      if (status !== "success") return;
      if (!sessionId || !/^cs_(?:live|test)_[a-zA-Z0-9]{8,200}$/.test(sessionId)) {
        setVerifying(false);
        setCheckoutNotice("We could not verify this checkout. Your bag is unchanged.");
        window.history.replaceState({}, "", "/bag");
        return;
      }
      controller = new AbortController();
      try { sessionStorage.setItem(pendingKey, sessionId); } catch { /* Keep the return URL for refresh. */ }
      setVerifying(true);
      setCheckoutNotice("Checking your payment with Stripe…");
      fetch(`/api/checkout/confirmation?session_id=${encodeURIComponent(sessionId)}`, {
        signal: controller.signal, cache: "no-store",
      }).then(async (response) => {
        if (!response.ok) throw new Error("Payment verification unavailable");
        const result = await response.json() as { verified?: boolean; state?: string; orderNumber?: string };
        if (controller?.signal.aborted) return;
        if (result.verified === true) {
          setPaid(true);
          try {
            const key = `kalethon-checkout-${sessionId}`;
            const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
            if (Array.isArray(saved)) {
              sessionStorage.removeItem(key);
              removePurchased(saved);
            }
          } catch { /* Payment is verified even when tab storage is unavailable. */ }
          setCheckoutNotice(result.orderNumber
            ? `Payment verified. Your order reference is ${result.orderNumber}.`
            : "Payment verified. Your confirmation email will include your order reference.");
        } else if (result.state === "unsuccessful") {
          setCheckoutNotice("Payment did not complete. Review your bag before starting another checkout.");
        } else {
          setPaymentPending(true);
          setCheckoutNotice("Your payment is awaiting confirmation. You can check its status again here.");
          return;
        }
        try {
          sessionStorage.removeItem(pendingKey);
          sessionStorage.removeItem(`kalethon-checkout-${sessionId}`);
        } catch { /* Stripe has confirmed the outcome. */ }
        setPaymentPending(false);
        window.history.replaceState({}, "", "/bag");
      }).catch(() => {
        if (controller?.signal.aborted) return;
        setPaymentPending(true);
        setCheckoutNotice("We could not reach payment confirmation. Your bag is saved. Check the payment status again before paying.");
      }).finally(() => {
        if (!controller?.signal.aborted) setVerifying(false);
      });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller?.abort();
    };
  }, [ready, removePurchased, paymentAttempt]);

  const checkout = async () => {
    if (!termsAccepted || !canCheckout || verifying || cancelUnconfirmed || paymentPending || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lines.map(({ item, product }) => ({ ...item, unitAmount: product!.price })), termsAccepted, marketingConsent, deliveryCountry }),
      });
      const data = await response.json();
      if (response.status === 409) refresh();
      if (!response.ok || typeof data.url !== "string") throw new Error(data.message || "Secure checkout could not start.");
      if (typeof data.sessionId === "string") {
        try {
          if (typeof data.cancelToken === "string") sessionStorage.setItem(`kalethon-cancel-${data.cancelToken}`, data.sessionId);
          sessionStorage.setItem(`kalethon-checkout-${data.sessionId}`, JSON.stringify(items.map(({ id, quantity }) => ({ id, quantity }))));
        } catch { /* Preserve bag on return if storage is unavailable. */ }
      }
      window.location.assign(data.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Secure checkout could not start.");
      setBusy(false);
    }
  };

  const paymentNotice = checkoutNotice && <>
    <p className="bag-success" role="status">{checkoutNotice}</p>
    {paymentPending && <button type="button" className="bag-retry" disabled={verifying} onClick={() => {
      setVerifying(true);
      setPaymentAttempt((value) => value + 1);
    }}>{verifying ? "Checking payment…" : "Check payment status"}</button>}
  </>;
  if (!ready) return <section className="bag-shell"><p>Preparing your bag…</p></section>;
  if (items.length === 0) return <section className="bag-empty"><span>0</span>{paymentNotice}<h2>{paid ? "Order received." : "Your bag is empty."}</h2><p>Choose a finished colourway and size from the collection.</p><Link href="/#pieces">Shop KALËTHON clothing ↗</Link></section>;

  return <section className="bag-shell">
    <div className="bag-items">
      <div className="bag-list-heading"><span>{items.length} design{items.length === 1 ? "" : "s"}</span><button type="button" onClick={clear}>Clear bag</button></div>
      {lines.map(({ item, product, problem }) => <article className="bag-item" key={item.id}>
        <div className="bag-item-media">{item.previewMode === "photograph" || !livePreviewAssets[item.productId] ? <Image src={item.image} alt={`${item.name} in ${item.bodyColour}`} width={300} height={352} unoptimized /> : <GarmentColourPreview productId={item.productId} name={item.name} bodyColour={item.bodyColour} collarColour={item.collarColour} cuffColour={item.cuffColour} />}</div>
        <div><h2>{item.name}</h2><dl><div><dt>Colour</dt><dd>{item.bodyColour}</dd></div><div><dt>Style</dt><dd>{item.finish}</dd></div><div><dt>Fit / size</dt><dd>{item.fit} / {item.size}</dd></div><div><dt>Sleeve</dt><dd>{item.sleeve}</dd></div><div><dt>Signature</dt><dd>{item.branding}</dd></div></dl>{catalogue && problem && <p className="bag-line-warning" role="status">{problem}</p>}{product && typeof item.unitAmount === "number" && product.price !== item.unitAmount && <p className="bag-line-warning">Current unit price {formatGBP(product.price)}. Previously {formatGBP(item.unitAmount)}.</p>}<button type="button" onClick={() => removeItem(item.id)}>Remove</button></div>
        <div className="bag-item-price"><strong>{product ? formatGBP(product.price * item.quantity) : "—"}</strong><label>Quantity<select value={item.quantity} onChange={(event) => setQuantity(item.id, Number(event.target.value))}>{[1,2,3,4,5].map((quantity) => <option value={quantity} key={quantity}>{quantity}</option>)}</select></label></div>
      </article>)}
    </div>
    <aside className="bag-summary">
      {paymentNotice}
      <p className="eyebrow light">Order summary</p><div><span>Items</span><b>{items.reduce((sum, item) => sum + item.quantity, 0)}</b></div>
      <div className="bag-total"><span>Subtotal</span><strong>{subtotal === null ? "—" : formatGBP(subtotal)}</strong></div>
      {catalogueError ? <p className="bag-error" role="alert">Current prices and stock could not be checked. <button type="button" className="bag-retry" onClick={refresh}>Try again</button></p>
        : !catalogue ? <p role="status">Checking prices and stock…</p> : null}
      {items.length > 12 && <p className="bag-error" role="alert">Checkout accepts up to 12 design and size combinations per order.</p>}
      {ordersOpen === false && <p className="bag-error" role="status">Online ordering is currently unavailable. Your pieces remain in your bag. <button type="button" className="bag-retry" onClick={refresh}>Check again</button> or <Link href="/contact">contact the team</Link>.</p>}
      {ordersOpen === null && <p role="status">Checking ordering availability…</p>}
      {deliveryCountries.length>0&&<div style={{display:"grid",gap:8}}><label htmlFor="delivery-country">Delivery country</label><select id="delivery-country" value={deliveryCountry} onChange={event=>{setDeliveryCountry(event.target.value);setTermsAccepted(false);}} style={{minHeight:44,color:"#10110f",background:"#faf9f6",padding:8}}><option value="">Choose delivery country</option>{deliveryCountries.map(country=><option key={country.code} value={country.code}>{country.label}</option>)}</select><small>Review the configured delivery services, charges and applicable taxes in Stripe before payment.</small></div>}
      <p>Prices are listed in GBP. Confirm the final total, delivery charges and any applicable taxes before paying. <Link href="/delivery-to">Delivery information ↗</Link></p>{ordersOpen===true&&!deliveryCountries.length&&<p className="bag-line-warning">Address selection is available, but delivery services and charges are not verified here. Contact client services to confirm the details before ordering.</p>}
      <label><input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} /><span>I have checked every specification and agree to the <Link href="/legal/terms-and-conditions" target="_blank">terms</Link> and <Link href="/legal/returns-and-refunds" target="_blank">returns policy</Link>.</span></label>
      <label><input type="checkbox" checked={marketingConsent} onChange={(event) => setMarketingConsent(event.target.checked)} /><span>Send me occasional KALËTHON news. Optional.</span></label>
      <button type="button" disabled={!termsAccepted || !canCheckout || verifying || cancelUnconfirmed || paymentPending || busy} onClick={checkout}>{busy ? "Opening secure checkout…" : ordersOpen === null ? "Checking ordering availability…" : ordersOpen === false ? "Ordering unavailable" : "Continue to secure checkout"}</button>
      {message && <p className="bag-error" role="alert">{message}</p>}
      <small>Stock is reserved when secure checkout opens. Use the return link in Stripe to cancel checkout and release your pieces.</small>
    </aside>
  </section>;
}
