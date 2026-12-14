# KALËTHON P0–P12 release train — 12 December 2026

Scope: all seven workstreams from the portfolio review, preserving existing KALËTHON design, D1 commerce, Stripe webhooks, stable SKU identities and quote/approval workflows. No paid provider activation, production stock conversion, purchase, refund or publication is authorised by a code merge. Do not treat a green build as a deployed business.

## Division ownership

- Lifestyle: Men and Women; Performance: Sport. Existing design pages and catalogue validation.
- Studio, Leather (including jackets; no footwear), Fight (boxing/MMA apparel and protective concepts) and Sports Goods: enquiry-only until independently approved samples, applicable test evidence, exact SKU/size/lot stock, cost, shipping and product release.
- Teams & Pro is a division of the main KALËTHON site (kalethon.com/collections/team-pro, /pro/designer, /pro/quote, /account). Owner confirmed consolidation; the historical pixel-perfect-render-6809 repository is not a separate active customer product or integration target. Preserve historical data; no automatic migration, deletion or shared identity. Existing designer, roster, structured quote, proof and handover remain authoritative. Next: approved quote-to-order, controlled deposit/invoice and factory capacity.
- PLAY (players/organisers) and VENUE (venue management) are separate booking products. Identify actual repositories, legal owner and API contracts before offering links, booking or shared identity.
- Manufacturing, Intelligence and Connect are shared operational capabilities, not independent storefront checkout ranges.

## Execution and acceptance gates

| Phase | Acceptance evidence (not a claim of completion) |
|---|---|
| P0 | Main commit verified at public domain; protected merge policy; production readiness report and backup/restore drill. First batch adds explicit activation diagnostics and removes static SEO offers. |
| P1 | Trusted gateway and direct origin isolation; role matrix, negative access tests, private evidence store, controlled versioned migrations and durable limits. First batch enforces portrait consent and bounded JSON. |
| P2 | Signed product release approval; exact physical variant counts; guarded stock conversion and reservation/release tests. |
| P3 | Provider test account: payment, cancellation, retries, duplicate/late webhooks, fulfilment, carrier, refund and financial reconciliation. |
| P4 | Supplier portal and document upload, authorised PO lines, independent quality disposition, receiving and lot/SKU allocation, auditable stock release. |
| P5 | Branded division hub and existing navigation, then real keyboard/assistive technology and responsive browser checks at 320/390/768/1024/1440/1920. |
| P6 | Explicitly enabled verified identity; cross-customer tests, synced wardrobe, returns and tracking. |
| P7 | Native iOS/Android project, signed builds, push and camera/scanner permissions, accessibility and PWA parity. |
| P8 | Read-only MCP, approved tool scopes, structured output, global spend controls, consent and provider-specific evaluation. |
| P9 | Omniqora and CricLume signed, idempotent, disabled-by-default partner contracts; Zoryn Pay only after its payment release gates. |
| P10 | Scoped partner API, organisation access isolation, explicit linking/revocation and B2B workflows; no direct database access. |
| P11 | Opt-in membership, loyalty ledger, campaign consent, validated feeds and unsubscribe. |
| P12 | Reconciled commercial analytics, integration monitoring, performance, accessibility, security and operational signoff. |

Each phase must have tests, reviewed source, rollback, deployment checks and named business owner. Native devices, external credentials, actual samples and supplier contracts cannot be verified in source CI. No new Lovable dependencies or credits. Track pending work explicitly; do not enable services simply because an environment key exists.

## Second foundation batch
Read-only partner API for catalogue and availability (P9/P10) and staff division coverage dashboard (P12). Disabled by default; no external consumer or production credentials have been activated. See [partner contract](PARTNER-CATALOGUE-API.md).

## Third foundation batch
Internal purchase authorisation register (P4) links reviewed costings to balanced variant breakdowns and independent, revision-guarded decisions. Explicit migration and further supplier issuance and warehouse lot release remain required. See [purchase authorisations](PURCHASE-AUTHORISATIONS.md).

## Fourth foundation batch
Private account edit and launch preference register (P6/P11), account-first mobile dock and PWA shortcuts (P5/P7), explicit migration and negative access checks (P1). Feature off by default; no customer data or campaign activation. See [customer account](CUSTOMER-ACCOUNT.md).

## Fifth foundation batch
Global D1 daily AI admission limits (P0/P1/P8), explicit paid-preview activation, safe fallback and read-only readiness diagnostics. Explicit migration and live provider verification remain required.

## Sixth foundation batch
Controlled single-receipt stock posting (P2/P4): verified size rows, independently counted full receipt, current approved procurement and inspection evidence, atomic duplicate/reservation guards and movement ledger. Maintenance disabled by default; apply migration and verify real evidence and recall procedure before use. See [receipt stock release](RECEIPT-STOCK-RELEASE.md).

## Partner handover batch
Signed and idempotent, division-scoped non-personal trade intake and independent staff review (P9/P10/P12); explicit migration and partner consent/consumer verification required. See [trade API](PARTNER-TRADE-API.md).

## Product publication batch
Independent publication requests, review and separate gated activation of existing fully unsold posted apparel (P2/P4), with atomic current evidence and variant stock guards. Explicit migration, recall and real operations checks required. See [publication](PRODUCT-PUBLICATION.md).

## Operator preflight batch
Owner-only read-only schema contract inventory and division PWA offline fallback (P0/P1/P5/P7/P12). Object/column presence is not a production migration or release certificate. See [schema preflight](MIGRATION-READINESS.md).

## Consolidated Teams & Pro account
Main-site explicit opt-in professional enquiry tracking and immutable submission ownership (P5/P6/P9/P10), bounded body reads, separate migration, status-only API and private UI. No historical guest claims, cross-app account linking or new standalone Teams service. See [professional account](PRO-ACCOUNT.md).

## Operational metrics integrity
P12/P3: exact rolling-window paid GBP records, subtotal and exclusion counts; do not claim profit without historical cost/refund/settlement evidence. Full inbox count separated from displayed page. See COMMERCE-GUARDRAILS.md.

## Main-site membership trial
P6/P11: separate opted-in account membership, auditable events and non-redeemable test-only order-linked credit/void ledger; owner review and existing Stripe read-only evidence. No live rewards or redemption. See [membership trial](MEMBERSHIP-TRIAL.md).

## Supplier order evidence batch
P4/P12: current purchase-linked immutable preparation and separately gated external issuance, acknowledgement and cancellation evidence register; no supplier transmission, binding order, payment or stock mutation. See [supplier order evidence](SUPPLIER-ORDER-EVIDENCE.md).

## Main-site reusable kit style library
P5/P6/P7/P10: account-scoped non-personal style templates in existing /pro/designer, 30 per account, duplicate and deletion controls, explicit roster reset on load. No separate Teams product or user migration.

## Product safety withdrawal batch
P2/P4/P12: conservative whole-SKU persistent safety incident register, atomic catalogue withdrawal, prior and late order holds, packing/dispatch/republication/receipt-posting safeguards. No automatic safety release or external recall actions. See [safety hold](SAFETY-HOLD.md).

## Refund evidence batch
P3/P12: separately authorised immutable provider observation history, test/live mode and discrepancy flags, current local revision checks and bounded response. No financial state mutation or payout reconciliation.

## Integrated professional customer milestones
P5/P6/P10/P12: main-site commercial and manufacturing planning projections linked to current quotation and proof with privacy-safe similar-enquiry flow. No separate Teams product, payment or production release.

## Production planning concurrency guard
P1/P4/P6/P12: exact proof recheck and unique audit-event gate in atomic production-plan updates; bounded same-origin staff mutations; stale/missing artwork cannot show release-planning readiness. No factory, payment or production activation.

## Full supplier invoice evidence
P4/P12: owner-independent evidence review links acknowledged supplier order, approved amount and independently counted full posted receipt; blocks mismatches, duplicate references and recorded safety holds; exception route. Explicit migration and activation flag. No accounts payable/payment or tax posting.

## Main-site installable web app
P5/P7/P1: discoverable installation route, browser-controlled explicit install prompt, platform instructions, stable manifest identity and credential-free static offline shell. No separate Teams app or native store build. See [PWA install](PWA-INSTALL.md).
