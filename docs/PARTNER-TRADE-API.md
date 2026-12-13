# KALËTHON Connect — signed non-personal trade request pilot (P9/P10)
Server-to-server only. Requires existing partner API activation, a distinct partner credential with trade:request scope and authorised divisions, KALETHON_PARTNER_TRADE_ENABLED=true, KALETHON_PARTNER_TRADE_DAILY_LIMIT=1..100 and the explicit db/migrations/20261212_partner_trade.sql migration. Default off. No automatic business or identity linking.

POST /api/v1/trade-requests (application/json, no Origin or query). Required fields only:
- externalId: opaque lowercase UUID created and persisted by the partner before sending. Never encode a name or contact.
- department, category, product: exact entries from lib/kalethon-departments.ts (excluding Team services). Teams, Fight, Leather, Studio, Sports Goods, Lifestyle and Performance supported when the configured division scope permits.
- quantity: integer 1..10000.
- decoration: undecided, none, embroidery, sublimation, debossing or print.
- authorised: true; consentVersion: partner-trade-v1. Partner must record explicit user approval to send this non-personal product enquiry; this field is a partner attestation, not proof of consent.

Headers: Authorization: Bearer CLIENT_ID.RANDOM_SECRET; X-Kalethon-Timestamp: UTC epoch seconds, max 300 seconds skew; X-Kalethon-Signature: v1=lowercase HMAC-SHA256 hex. HMAC key is the UTF-8 complete CLIENT_ID.RANDOM_SECRET (without Bearer). Sign UTF-8 string of "kalethon-trade-v1", "POST", "/api/v1/trade-requests", timestamp and exact JSON text joined by LF (no extra newline). The bearer credential is already verified against the stored digest. Signature is request integrity/freshness, not a second independent factor. Never log headers or keys.
201 new, 200 exact semantic retry, 409 reused reference with changed fields, 429 daily new-request limit, 403 scope/origin, 401 invalid identity/signature, 503 configuration/storage. Retries use the same externalId and payload with freshly signed timestamp. Atomic per-partner UTC daily ceiling; no duplicate inserts even at quota. Existing isolate limiter is supplemental.

GET /api/v1/trade-requests?externalId=UUID uses same bearer scope and no Origin; returns only own allowed division status and timestamps, not reviewer notes/identity. Missing or out-of-scope reference: 404. Partner retains local mapping. Status received/follow-up/declined. Trade staff review via /admin/partner-trade, one immutable review. No names, emails, rosters, addresses, private documents, price, quote issuance, payments, stock or supplier actions. Internal notes must not include personal data. Follow-up requires the approved partner channel and existing KALËTHON quotation workflow separately.

Activation requires agreed business/consent contract, secret rotation/revocation, data retention and production gateway review; run test partner/tenant isolation and signature/retry tests. No actual partner or external consumer activated in this release.

Owner-confirmed: Teams & Pro is integrated within the main KALËTHON site, not a separate active SaaS. Partner intake is for external approved organisations (such as CricLume/Omniqora) into this same retail domain; do not route to the historical standalone Teams repository.
