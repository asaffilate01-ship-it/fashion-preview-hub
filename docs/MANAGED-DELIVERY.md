# Managed delivery and tax

Managed delivery is opt-in. Existing deployments with no mode retain their previous country selection; this is not proof that shipping charges or tax are correct.

Set KALETHON_SHIPPING_MODE=managed, KALETHON_SHIPPING_RATES to a JSON object mapping approved ISO country codes to arrays of existing Stripe ShippingRate IDs (one to five per market), and KALETHON_TAX_MODE to manual, automatic-inclusive, or automatic-exclusive. Use IDs created for the relevant test/live account and GBP; verify all actual amounts, carrier service, delivery estimates, any free-shipping rules and tax registration with the merchant. No automatic rate creation or tax registration. Invalid managed configuration blocks new checkout; existing payments and webhooks remain independent.

The bag requires one configured country, and the server independently restricts the Stripe shipping address to that country and attaches only its configured rates. No provider IDs are sent in public store status. Stripe shows the final total. Automatic tax is requested only for explicitly configured automatic modes; inclusive or exclusive line price behavior is specified. This is not live carrier quoting, fulfilment, duties calculation, or proof of tax compliance.

Verify in the Stripe test environment: each permitted country, unavailable countries, real shipping rates, promotion codes, tax calculations, cancellation, completed webhook and order email. Do not activate without approval and a reconciled production release. Reference: https://docs.stripe.com/api/checkout/sessions/create and https://docs.stripe.com/payments/checkout/shipping.

## Public market guides

The public delivery hub and region guides use the same delivery policy at request time. Configured means rate IDs are present, not provider verification. Legacy address selection is clearly marked unverified; unsupported editorial markets are enquiry-only. No public rate IDs, fixed shipping durations, free-shipping promise, assumed local-currency conversion or country-of-manufacture claim. GBP item prices and final checkout review are retained. No actual rates, provider keys, tax settings or checkout behaviour are changed by the market-guide UI.
