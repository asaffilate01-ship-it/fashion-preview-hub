# KALËTHON go-live checklist

## Complete in the codebase

- Customer-facing `/customise` is hidden and redirects to the finished collection.
- Every visible catalogue colour swatch uses a saved product or campaign image.
- People photography never uses browser colour overlays.
- The Virtual Viewing Room has camera/upload, consent and FASHN request/status flows.
- Stripe Checkout, signed Stripe webhooks, paid-order records and order emails are implemented.
- Product, inventory, order, enquiry and KPI administration is implemented at `/admin`.
- SEO metadata, canonical URLs, structured data, robots, sitemap, favicons, Open Graph, journal pages and delivery landing pages are present.
- PWA manifest, icons, offline route and responsive mobile navigation are present.

## Production connections required

1. Deploy the latest tested `main` commit to the production host used by `kalethon.com`.
2. Provision the `DB` D1 binding and apply `drizzle/0000_stormy_nekra.sql`.
3. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in the production host.
4. Add the Stripe webhook endpoint `https://kalethon.com/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired` and `checkout.session.async_payment_failed`.
5. Set `RESEND_API_KEY`; verify `kalethon.com` in Resend so `orders@kalethon.com` can send to customers and `hello@kalethon.com`.
6. Set `FASHN_API_KEY` and complete one real mobile and desktop try-on.
7. Set `ADMIN_EMAILS=hello@kalethon.com` and verify the production identity headers/sign-in flow before entering stock.
8. Approve physical samples, graded size charts or equipment drawings, BOMs and lab evidence using the draft manufacturing library (`/admin/specifications`). Enter only approved products, SKUs, prices, stock, reorder points and cost prices in `/admin`. Convert pooled garment stock only using the explicit maintenance procedure in `docs/VERIFIED-SIZE-STOCK.md`; verify all reservations and physical counts first.
9. Configure real shipping prices/times, production lead times, tax treatment and the final returns address.
10. Run a live £1 Stripe order through payment, webhook, order email, inventory reduction, admin fulfilment, refund and customer receipt.
11. Make the storefront public and attach `kalethon.com` to the same deployment that contains this source.
12. Submit `https://kalethon.com/sitemap.xml` to Google Search Console and Bing Webmaster Tools after deployment.

## Launch gate

Do not announce the store as open until steps 1–11 have been exercised against production. A successful build proves the source compiles; it does not prove payments, email, database persistence, stock control or virtual try-on credentials.

### Staff access

On Sites, the default identity provider is `sites`. On an origin protected by Cloudflare Access, set `ADMIN_IDENTITY_PROVIDER=cloudflare-access` before upgrading. Only the configured provider’s identity header is accepted.

Configure comma-separated, exact email addresses on the server. Staff assigned multiple roles receive the combined sections. The dashboard and admin APIs use the identity supplied by the hosting gateway. Restrict origin access to that gateway and configure it to remove caller-supplied identity headers before setting the verified identity.

| Variable | Dashboard access |
| --- | --- |
| ADMIN_EMAILS | All sections including sales and profit |
| MERCHANDISING_EMAILS | Products, product costs, pricing and stock |
| FULFILMENT_EMAILS | Orders and fulfilment status |
| CUSTOMER_SERVICE_EMAILS | Customer and trade enquiry inbox |
| PRODUCTION_EMAILS | Production planning and manufacturing specification library |
| TRADE_EMAILS | Enquiry inbox, proofs, trade pricing and handover worksheets |

### Catalogue access for AI clients

Connect a Streamable HTTP MCP client to `/api/mcp` on the deployed store. The public `search_catalogue` tool accepts a search query and optional result limit (1–20). It returns current published prices in GBP minor units and product-level availability from the same D1 catalogue used by the storefront. It exposes no order or staff operations. Verify a known SKU and price after binding D1. No model-provider key is needed for this endpoint.

The read-only `lookup_size_guide` tool accepts a garment size label such as `M`, `UK 10` or `34R`. It returns the store’s chart measurements and a link to the relevant conversion table. It works independently of D1. Use `search_catalogue` for product-level availability.

### v0.2 manufacturing and size controls

Use `/admin/specifications` and `/admin/specifications/measurements` for the 73 draft product-family briefs and 59 graded POM blocks. Draft dimensions are not approved size charts; retain actual SKU and physical sample approval gates. The Studio range remains enquiry-only. Confirm each approved label, pattern revision, size set and lab report before publishing any new offer.

### Optional customer account pilot

The account is disabled unless both `KALETHON_CUSTOMER_ACCOUNTS_ENABLED=true` and `KALETHON_CUSTOMER_GATEWAY_VERIFIED=true` are set with the Sites identity provider. The second switch is a merchant attestation, not automatic verification. Before enabling, confirm the gateway issues a verified email header, strips caller-supplied identity headers, protects the direct origin, and never caches private HTML or API responses. Test two independent customers and a forged identity request. See `docs/CUSTOMER-ACCOUNT.md`. Do not enable without approval.
