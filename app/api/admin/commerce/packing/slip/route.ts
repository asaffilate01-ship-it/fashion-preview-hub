import { getAdminIdentity } from "@/lib/admin-auth";
import { getOrderPackingDetails } from "@/db/commerce";
import type { OrderPackingDetails } from "@/lib/commerce-types";

export const dynamic = "force-dynamic";

function escape(value: string) {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, char => entities[char]);
}

function slip(details: OrderPackingDetails, nonce: string) {
  const reference = escape(details.orderNumber);
  const units = details.items.reduce((sum, item) => sum + item.quantity, 0);
  const items = details.items.map(item => `<tr>
    <td><span class="check"></span></td><td><strong>${escape(item.name)}</strong><br>${escape(item.sku)}
    <div>${escape(item.specification)}</div></td><td>${item.quantity}</td></tr>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Packing slip · ${reference}</title><style nonce="${nonce}">
    *{box-sizing:border-box}body{margin:0;background:#f1f0ec;color:#241f21;font:16px/1.5 system-ui,sans-serif}
    main,nav{max-width:48rem;margin:auto;padding:1.25rem}main{background:white;padding:clamp(1rem,5vw,3rem);overflow-wrap:anywhere}
    nav{text-align:right}button{font:inherit;min-height:44px;padding:.5rem 1rem;color:white;background:#48232c;border:0;border-radius:.35rem;cursor:pointer}
    header{border-bottom:2px solid;padding-bottom:1rem}h1{font:normal 2.1rem Georgia,serif;margin:.5rem 0}h2{font-size:1rem}
    address{font-style:normal}table{width:100%;border-collapse:collapse;margin-top:1.5rem}th,td{padding:.65rem .25rem;border-bottom:1px solid #aaa;text-align:left;vertical-align:top}
    th:last-child,td:last-child{text-align:right}td:first-child{width:3.4rem}.check{display:inline-block;border:1px solid;width:1.1rem;height:1.1rem}.ref{font-size:.9rem}
    @media print{@page{margin:14mm}body{background:white;font-size:10pt}nav{display:none}main{max-width:none;padding:0}thead{display:table-header-group}tr,address{break-inside:avoid}}
    </style></head><body><nav aria-label="Print options"><button type="button" id="print">Print packing slip</button></nav><main>
    <header><strong>KALËTHON</strong><h1>Packing slip</h1><b>${reference}</b></header>
    <h2>Deliver to</h2><address>${details.recipient ? escape(details.recipient) + "<br>" : ""}${details.addressLines.map(escape).join("<br>")}</address>
    ${details.addressLines.length ? "" : "<p>Delivery address unavailable. Verify the address before dispatch.</p>"}
    <table><thead><tr><th colspan="3" class="ref">${reference} · ${units} ${units === 1 ? "unit" : "units"}</th></tr>
    <tr><th scope="col">Picked</th><th scope="col">Garment and specification</th><th scope="col">Qty</th></tr></thead>
    <tbody>${items || '<tr><td colspan="3">No item details recorded. Verify the order before dispatch.</td></tr>'}</tbody></table>
    </main><script nonce="${nonce}">document.getElementById("print").addEventListener("click",()=>window.print())</script></body></html>`;
}

export async function GET(request: Request) {
  const nonce = crypto.randomUUID();
  const headers = {
    "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
  };
  const user = await getAdminIdentity();
  if (!user) return new Response("Sign in to view the packing slip.", { status: 401, headers });
  if (!user.sections.includes("orders")) return new Response("Order access required.", { status: 403, headers });
  const id = new URL(request.url).searchParams.get("id");
  if (!id || id.length > 100) return new Response("Invalid order.", { status: 400, headers });
  try {
    const details = await getOrderPackingDetails(id, false);
    if (!details) return new Response("Order not found.", { status: 404, headers });
    if(details.inventoryHoldRevision)return new Response(details.inventoryHoldRevision.startsWith("safety:")?"Product safety withdrawal. Do not pack or dispatch this order.":"Inventory reconciliation required. Do not pack or dispatch this order.",{status:409,headers});
    return new Response(slip(details, nonce), { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  } catch {
    return new Response("Packing details could not be loaded. Refresh to try again.", { status: 503, headers });
  }
}
