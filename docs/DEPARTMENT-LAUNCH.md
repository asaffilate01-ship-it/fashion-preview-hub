# Department rollout — 8 December 2026

## Retail and trade boundaries

- Men's and women's apparel and sportswear: keep curated colourways and the existing verified catalogue, product pages, bag and Stripe checkout. Product-level availability is not size-level inventory; do not imply otherwise.
- Sports Goods: separate cricket, football, racket sports and training accessories from performance clothing. New categories and illustrated concepts use the existing structured quotation selection and server-side validation; no SKU, prices, stock or buying claims have been created.
- Leather: bags, handbags, totes, laptop folios, wallets, purses and pouches are concepts/enquiry-only; develop plain leather and signature Kinetic Weave variants, with approved physical samples and photography.
- Fight: combat equipment and apparel remain enquiry-only pending specifications, supplier approval and applicable testing. Team & Pro: existing designer, roster, quote and approval workflow remains unchanged. No unapproved orders.
- PLAY and VENUE are separate systems; do not introduce booking routes or shared identity without an agreed, tested API contract.

## Gates by department

Before publishing any SKU, establish supplier, approved sample, barcode, specification, unit/variant stock, costs, tax, shipping class, returns/warranty, country restrictions and applicable safety/testing evidence. Verify protective products independently. For clothing confirm size charts, fabric and wash care; for leather confirm materials, hardware, dimensions and finish; for equipment confirm sport-specific specifications and test evidence. Keep concept visuals clearly marked until replaced with approved product photography.

## Shared production gates

Use /admin/readiness and docs/GO-LIVE-CHECKLIST.md. Verify production main mapping, all D1 migrations (not only the initial migration), role and gateway authorization, Stripe secret and signed webhook, Resend verified sender, fulfilment/refunds, shipping and tax, real stock, and privacy controls for try-on. Native iOS/Android builds and device tests are distinct from PWA implementation. No production credentials, DB migrations, live payment or paid model calls in this change.
