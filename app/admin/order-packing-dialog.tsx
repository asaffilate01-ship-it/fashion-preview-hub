"use client";

import { useEffect, useRef, useState } from "react";
import type { CommerceOrder, OrderPackingDetails } from "@/lib/commerce-types";

export default function OrderPackingDialog({ order, onClose }: { order: CommerceOrder; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [details, setDetails] = useState<OrderPackingDetails | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/commerce/packing?id=${encodeURIComponent(order.id)}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const value = await response.json();
        if (!controller.signal.aborted) setDetails(value);
      }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [order.id, attempt]);

  return <dialog ref={ref} aria-labelledby="packing-title" onCancel={onClose}
    className="fixed inset-0 m-auto max-h-[85dvh] w-[min(32rem,92vw)] overflow-y-auto rounded-xl border bg-white p-6 text-stone-900 shadow-xl backdrop:bg-black/50">
    <header className="mb-5 flex items-start justify-between gap-4">
      <div><p>Packing details</p><h2 id="packing-title" className="text-xl font-semibold">{order.orderNumber}</h2></div>
      <button type="button" className="underline" onClick={onClose}>Close</button>
    </header>
    {error ? <div role="alert">Packing details could not be loaded. <button className="underline" onClick={() => { setError(false); setAttempt(value => value + 1); }}>Try again</button></div>
      : !details ? <p role="status">Loading packing details…</p> : <>
        <a href={`/api/admin/commerce/packing/slip?id=${encodeURIComponent(order.id)}`} target="_blank" rel="noopener noreferrer"
          className="mb-5 inline-flex min-h-11 items-center rounded border px-4 font-semibold">Open printable packing slip ↗</a>
        <h3 className="font-semibold">Deliver to</h3>
        {details.recipient && <p>{details.recipient}</p>}
        {details.addressLines.length ? <address className="not-italic">{details.addressLines.map((line, index) => <div key={index}>{line}</div>)}</address>
          : <p>Delivery address unavailable. Verify the address in Stripe before dispatch.</p>}
        <h3 className="mt-6 font-semibold">Items to pack</h3>
        {details.items.length ? <ul className="divide-y">{details.items.map((item, index) => <li key={index} className="py-3">
          <strong>{item.quantity} × {item.name}</strong>{item.sku && <div>{item.sku}</div>}{item.specification && <p>{item.specification}</p>}
        </li>)}</ul> : <p>No item details recorded. Check the order in Stripe.</p>}
        <h3 className="mt-6 font-semibold">Recent status changes</h3>
        {details.changes?.length ? <ol className="divide-y">{details.changes.map(change => <li key={change.id} className="py-2">
          <p>{change.field === "status" ? "Order" : "Fulfilment"} · {change.previous.replaceAll("_", " ")} → {change.value.replaceAll("_", " ")}</p>
          <small>{change.actor} · <time dateTime={change.createdAt}>{new Date(change.createdAt).toLocaleString("en-GB")}</time></small>
        </li>)}</ol> : <p>No status changes recorded.</p>}
      </>}
  </dialog>;
}
