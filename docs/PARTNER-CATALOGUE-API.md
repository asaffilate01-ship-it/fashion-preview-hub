# KALËTHON Connect — read-only partner catalogue pilot

Both endpoints are off by default. Merchant-controlled configuration must explicitly enable the pilot and provide a bounded list of independently issued, random bearer credentials. No cross-application identity, ordering, payments, private data, supplier evidence or stock mutation. This is a receiving-side API, not a verified live connection to Omniqora, CricLume, Zoryn Pay, PLAY or VENUE.

- GET /api/v1/catalogue?division=performance&limit=20&after=KAL-EXAMPLE: bounded cursor pagination; only known featured designs with matching published catalogue SKU/slug and valid current price. Division-scoped results. Price in GBP minor units; no product stock or private internal identifiers.
- GET /api/v1/availability?sku=KAL-POLO-BONE: separately scoped availability snapshot; only complete, reconciled size rows qualify as verified; no quantities, reservations or payment.
- Authentication: Authorization: Bearer CLIENT_ID.RANDOM_SECRET. Generate at least 32 random bytes securely, base64url without padding (43 characters), store only its lowercase SHA-256 hex digest in the KALËTHON secret configuration. Never commit or transmit real tokens in chat. Use HTTPS, server-to-server only.
- KALETHON_PARTNER_API_ENABLED=true and KALETHON_PARTNER_CLIENTS JSON array with objects containing exactly id, digest, scopes, divisions. Each ID and digest must be unique, IDs 3–48 lowercase letters/digits/hyphens starting with a letter. scopes: catalogue:read and/or availability:read. divisions: one or more of lifestyle, performance, studio, leather, fight, teams, equipment. A separate credential per partner; revoke by removing it from the secure configuration. No auto-provisioning.
- 401 invalid credentials; 403 forbidden scope, division or cross-origin browser; 404 missing/out-of-scope SKU; 400 bad query; 503 disabled/misconfigured/unavailable catalogue. Fail closed, no cached private responses.
- Existing per-isolate limits are a temporary abuse guard, not distributed quotas. Production requires provider-level abuse limits, secure logging redaction, credential rotation, verification from approved server origins, and gateway review. Do not activate yet.

Next: independent consuming adapter in Omniqora; CricLume teamwear enquiry handover needs separate signed idempotent write contract, review, consent and isolation. Zoryn Pay payment integration has its own release gates. PLAY/VENUE remain separate until repos and contracts are confirmed. Public design hub is not a booking service.

A separate default-off `trade:request` scope now supports signed non-personal enquiry intake and review status. See [trade request contract](PARTNER-TRADE-API.md). Existing read-only scopes remain unchanged.
