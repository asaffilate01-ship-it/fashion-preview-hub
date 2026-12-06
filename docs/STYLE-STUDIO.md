# Style Studio and agent discovery — December 2026

The new /stylist route uses an editorial design list joined by SKU to the published commerce catalogue. Structured choices (occasion, department, colour, design size, text, unit budget, product stock, sort) are passed as GET parameters. No customer profile, photo, external LLM request or additional service is required. /compare accepts up to three distinct design slugs; the user can return to each real product, save it, consult sizing or enter the existing virtual fitting room.

When the commerce catalogue is unavailable, editorial browsing is explicitly labelled and no live price or stock is invented. Budget and positive tracked stock filters exclude unknown data. When the catalogue is successfully read, inactive/unpublished SKUs are not presented. Product-level inventory is not size-level inventory.

MCP tools find_style_pieces and compare_style_pieces expose the same validated, read-only matching logic. An LLM client can call them, search_catalogue and lookup_size_guide; no provider credentials, autonomous purchase, customer data or new token-based access are enabled. This is deterministic discovery, not a generative AI chatbot. Keep provider calls server-side if a future optional generative layer is configured; require consent before sharing private content and human approval before financial actions.

Benchmarks: Nike UK price/size/colour/sport filters, Gymshark UK activity and colour discovery, Medusa modern-dtc-starter variant catalogue and curated collections, Medusa dtc-starter account/order architecture, official MCP TypeScript SDK (retain existing pinned v1 package for compatibility until separately tested upgrade). Use current brand tokens, do not copy competitor layouts.

Older PRs #1–#3 diverged from main and contain checkout, webhook, database and CSS changes; do not merge the stale stack wholesale. Reconcile useful changes individually. Production browser verification, credentials, provider testing and size-level inventory migration remain outstanding.
