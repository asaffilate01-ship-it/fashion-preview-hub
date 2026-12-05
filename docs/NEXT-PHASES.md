# KALËTHON commerce upgrade plan

## This release
- Browser-local, bounded saved edit for known catalogue colourways. No stored prices, portraits, payment or identity data; no account sync.
- Compact mobile shopping dock and tablet navigation, with existing desktop editorial identity retained.
- Privacy-first offline shell: no dynamic or private page caching, purge previous KALËTHON shell cache.
- Catalogue MCP search matches accent-insensitive terms, descriptions and departments; size-level inventory is explicitly unverified.
- Storage-blocked browser handling and reduced-motion scroll behavior.

## Next priorities (not implemented by this release)
1. Size-level SKU inventory, migration and reconciliation against existing pooled stock; no fake size availability or live migration without approval.
2. End-to-end payment, signed webhook, refunds, delivery, email, and fulfilment validation in the authorized production environment.
3. Customer accounts and authenticated cross-device saved edits, order history, returns and opt-in launch alerts.
4. Catalogue-grounded stylist: filter by occasion, sport, size design, material and budget; read-only MCP tools first; cite real products, no invented prices or stock, no autonomous orders.
5. Supplier and production agent: draft quotes and flag discrepancies, human approval before sending, purchasing or issuing invoices.
6. Real responsive browser checks at 320, 390, 768, 1024, 1440 and 1920 pixels, keyboard and reduced-motion checks, and performance audits. Verify the public domain after publishing from main.

References: Gymshark shopping app, lululemon wishlist, Medusa Next.js starter, Bagisto Next.js commerce; independently implemented, not copied. Preserve the KALËTHON visual identity. No Lovable credits needed.
