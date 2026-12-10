# Verified size stock: controlled rollout

This change retains the existing D1 schema and reservation ledger. A tracked garment colourway may be converted to exact size rows only when the merchant explicitly enables KALETHON_SIZE_CONVERSION_ENABLED=true and pauses new checkout with CHECKOUT_ENABLED=false. No default conversion, no inferred physical quantities and no live provider calls.

Before conversion: verify production backup and recovery, drain all Stripe sessions (including pending asynchronous payments), reconcile real counts and open orders, and confirm every size count. /admin/size-activation requires inventory and product permission. The API uses the same permissions, same-origin POST, explicit confirmation and maintenance switches. A guarded D1 batch aborts if existing reservations, multiple rows, stale total, or conflicting SKUs are present. The old row is retained with zero stock and an audit movement.

Converted products expose size-specific counts, and bag/checkout requests reserve only the exact size row. Legacy pooled products continue unchanged. Cancellation and expiry release the existing allocation ledger. Paid events with missing size reservations can only consume the exact size if available; otherwise they record an inventory reconciliation entry in order history. Staff must inspect order packing details and resolve affected orders before dispatch. Refund/restocking remains manual.

Verify a controlled database and Stripe test account end to end: checkout, duplicates, concurrency, cancellation, late payment, stock decrement, packing, refunds and reconciliation. Do not reopen orders or roll back to code that cannot read converted rows until reviewed. No production conversion has been run.
