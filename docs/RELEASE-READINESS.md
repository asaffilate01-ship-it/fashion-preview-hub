# Release readiness and model-provider pilot

The overview-authorised /admin/readiness page checks the live deployment's published catalogue using a SELECT-only call with seed:false. Counts are aggregate. Missing records, invalid amounts and zero tracked availability are highlighted; product-level stock is not size-level inventory. Configuration checks show whether Stripe, webhook, Resend, FASHN, seller and staff pilot settings are present, not whether the provider works. No paid call, data write, credential value or customer record is exposed. The page is dynamic, private to overview/admin staff, and excluded from indexing.

Complete manual production checks from a trusted gateway: main deployment, identity-header stripping and origin lockdown, D1 schema and catalogue, tax/shipping, test checkout and payment/webhook, order email, packing/fulfilment and refund, FASHN sample, mobile/tablet/desktop testing. Do not run real payment tests or enable model providers without approval.

## Staff-only model provider configuration

The public local concierge continues to work without paid calls. The existing global KALETHON_CONCIERGE_PILOT=true switch remains off by default. To make a provider selectable, set its dedicated key and compatible structured-output model in secure server settings:

| Provider | Secret | Model setting |
| --- | --- | --- |
| OpenAI | KALETHON_CONCIERGE_OPENAI_KEY | KALETHON_CONCIERGE_OPENAI_MODEL |
| Claude | KALETHON_CONCIERGE_CLAUDE_KEY | KALETHON_CONCIERGE_CLAUDE_MODEL |
| Gemini | KALETHON_CONCIERGE_GEMINI_KEY | KALETHON_CONCIERGE_GEMINI_MODEL |

The client sends an explicit provider and consent. Changing the prompt or provider clears consent. Older callers omitting provider retain the original OpenAI-only behavior. All providers return a single closed-schema brief; runtime validation applies the same exact bounds and enums. No tools or commerce permissions are granted; providers cannot set prices, modify stock or buy anything. Requests use fixed endpoints, no redirects, no automatic retries/cross-provider failover, 12-second timeout and bounded model output; staff and isolate rate limits remain shared. Provider error falls back to browser-local suggestions. Configure provider-side hard usage controls, review data handling and run authorised real-provider tests before enabling. OpenAI requests set store:false; do not assume identical retention semantics for other providers.

References: Shopify launch checklist (https://help.shopify.com/en/manual/intro-to-shopify/initial-setup/setup-prepare-for-launch); Vercel AI SDK provider architecture (https://github.com/vercel/ai); Claude structured outputs (https://platform.claude.com/docs/en/build-with-claude/structured-outputs); Google Gemini generateContent (https://ai.google.dev/api/generate-content). Native HTTP adapters preserve the locked dependency tree; contracts tested with mocks, not live credentials.

## Shared paid AI admission ceiling
Before new paid requests, require KALETHON_TRY_ON_ENABLED=true plus KALETHON_TRY_ON_DAILY_LIMIT, or the existing concierge pilot flag plus KALETHON_CONCIERGE_DAILY_LIMIT. Both are whole counts 1–10000, configured separately. Apply the explicit idempotent SQL migration `db/migrations/20261212_ai_admission.sql` to the verified D1 database. Every valid request atomically reserves one admission across all workers for its UTC day; timeouts and failures consume the admission, no automatic retries or refunds. Missing settings/schema/DB fails closed, local concierge and editorial browsing continue. In-flight try-on status remains independently available with its signed token. This intentionally blocks new paid previews on older key-only configurations until controls are verified. These are request ceilings, not currency budgets; provider-side spending caps and WAF/client limits are still needed. Keep aggregate history under documented retention; no prompts, photos, IPs or identity stored by the counter. No real provider calls or production migration performed.
