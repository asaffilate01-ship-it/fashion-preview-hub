"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { CommerceOrder } from "@/lib/commerce-types";

type Cursor = { createdAt: string; id: string };
type Page = { orders: CommerceOrder[]; next: Cursor | null };

export default function OrderHistory({ refreshKey, children }: { refreshKey: CommerceOrder[]; children: (orders: CommerceOrder[]) => ReactNode }) {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState({ search: "", fulfilment: "", cursors: [null] as (Cursor | null)[] });
  const [result, setResult] = useState<{ query: typeof query; refreshKey: CommerceOrder[]; page: Page | null } | null>(null);
  const current = result?.query === query && result.refreshKey === refreshKey ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/commerce/orders", {
      method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", signal: controller.signal,
      body: JSON.stringify({ search: query.search, fulfilment: query.fulfilment, cursor: query.cursors.at(-1) }),
    }).then(async response => {
      if (!response.ok) throw new Error();
      const page: Page = await response.json();
      if (!controller.signal.aborted) setResult({ query, refreshKey, page });
    }).catch(() => { if (!controller.signal.aborted) setResult({ query, refreshKey, page: null }); });
    return () => controller.abort();
  }, [query, refreshKey]);

  const page = current?.page;
  return <section className="admin-panel">
    <div className="admin-panel-heading"><h2>Orders and fulfilment</h2></div>
    <form className="flex flex-wrap items-end gap-3 p-4" onSubmit={event => {
      event.preventDefault();
      setQuery({ ...query, search: draft.trim(), cursors: [null] });
    }}>
      <label className="grid grow gap-1">Order number, name or email
        <input className="min-h-11 rounded border px-3" type="search" maxLength={160} value={draft} onChange={event => setDraft(event.target.value)} />
      </label>
      <label className="grid gap-1">Fulfilment
        <select className="min-h-11 rounded border px-3" value={query.fulfilment} onChange={event => setQuery({ search: draft.trim(), fulfilment: event.target.value, cursors: [null] })}>
          <option value="">All statuses</option>
          {["unfulfilled", "processing", "packed", "shipped", "delivered", "returned"].map(status => <option key={status} value={status}>{status}</option>)}
        </select>
      </label>
      <button className="min-h-11 rounded border px-4" type="submit">Search</button>
    </form>
    {!current ? <p className="p-4" role="status">Loading orders…</p>
      : !page ? <p className="p-4" role="alert">Orders could not be loaded. <button className="underline" onClick={() => setQuery({ ...query })}>Try again</button></p>
      : <>
        {page.orders.length ? children(page.orders) : <p className="p-4" role="status">No orders match this view.</p>}
        <nav className="flex items-center justify-between gap-2 p-4" aria-label="Order history pages">
          <button className="min-h-11 px-2 disabled:opacity-40" disabled={query.cursors.length === 1} onClick={() => setQuery({ ...query, cursors: query.cursors.slice(0, -1) })}>Previous</button>
          <span aria-live="polite">Page {query.cursors.length}</span>
          <button className="min-h-11 px-2 disabled:opacity-40" disabled={!page.next} onClick={() => setQuery({ ...query, cursors: [...query.cursors, page.next] })}>Next</button>
        </nav>
      </>}
  </section>;
}
