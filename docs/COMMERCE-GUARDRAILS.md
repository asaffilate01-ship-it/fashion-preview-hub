# Commerce guardrails and operational navigation

Existing published catalogue records are retained. New and archived records cannot be activated through the general product editor. SKU, slug and tracking mode are immutable once created because historical payments and reservations use those identities. Product updates require the observed updated_at revision; duplicate/stale writes fail. Dedicated release approval and an explicitly reviewed publication flow are still needed. New draft products may have no photography and no stock, and are not exposed to buyers.

Paid orders with unknown product SKUs or insufficient pooled/verified-size stock are recorded with inventory reconciliation holds. Existing inventory audit entries also count as holds. Held orders cannot be marked packed, shipped, delivered or completed and cannot produce printable packing slips. The owner with order and inventory permissions may record a reconciliation reference after checking every affected item, actual stock and ledger. This is an attestation, not an automatic stock adjustment, payment refund or proof of physical stock. Refunded order status cannot be set without refunded payment status; provider refund reconciliation remains outstanding. Legacy previously shipped orders are not retroactively changed.

Public questions reject internal reserved subjects, bound request size, hide storage errors and atomically limit each normalised email to three enquiries in ten minutes, using compatible timestamps. Commerce mutations require same-origin requests, existing staff roles and trusted gateway. Review origin settings and gateway security on production. The current runtime rate limiter is per-worker, not a global abuse guarantee.

Mobile admin operational links are visible and wrap, navigation drawers scroll, desktop department disclosure dismisses on outside click/Escape, and customer account discovery remains accessible. These are responsive source changes; actual device/browser accessibility testing is still required.

## Native-like mobile administration

On phones up to 760px the fixed safe-area-aware dock replaces the scrolling tab strip, with up to four primary sections and a labelled More sheet for the remaining permissions (all sections shown directly if there are five or fewer). It cannot introduce a permission; the existing backend role guards remain authoritative. Desktop retains the sidebar and tablets retain their existing navigation. Confirm 320px layout, focus/escape, keyboard, safe areas and screen reader behavior on actual devices before release.
