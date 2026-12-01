# The Edit — encrypted runtime release contract

GitHub owns source; Cloudflare owns execution and storage. The public canonical host is www.jussco.company. FCR owns editorial decision authority. No Lovable dependency is required.

## Disabled deployment candidate

Copy wrangler.template.json to an untracked local config. Replace the D1 IDs with independently verified, distinct staging and production IDs and RELEASE_SHA with the exact approved candidate. Do not deploy placeholders or commit secrets. The entry point is field-note-worker.mjs, which wraps private-runtime.mjs and preserves the encrypted audience runtime, not the legacy plaintext runtime.

Apply migrations in numerical order only to the intended environment. Verify the existing subscriber and confirmation-history tables are empty before enabling v2 capture; if they contain records, stop and prepare an authorized migration preserving cancellation and suppression. Do not delete legacy tables or records. Capture and PRIVATE_STORAGE_READY must remain false during deployment.

Preserve existing bindings and secrets. Explicitly include the verified public TURNSTILE_SITE_KEY in the final configuration and verify its domain and action; provision TURNSTILE_SECRET using the provider's secret mechanism. Do not overwrite existing credentials with blank values.

## Key and provider readiness

- Generate independent random 256-bit AUDIENCE_IDENTITY_KEY and AUDIENCE_ENCRYPTION_KEY (64 lowercase hex characters each) inside an authorized secure provisioning environment. Store as Worker secrets; never log or commit them.
- Using the candidate privacy.mjs, seal STORAGE_SENTINEL from private-runtime.mjs with those exact keys. Insert the resulting subscriber_id and email_ciphertext into editorial_v2_storage_guard at singleton=1, only when the table is empty. Independently verify decrypt and keyed identity; do not automatically replace an existing sentinel. Back up keys through an approved secret recovery mechanism; rotation needs a separate migration and review.
- Verify the exact migrations, bindings, and sentinel before setting PRIVATE_STORAGE_READY=true. Keep CAPTURE_LIVE=false.
- Verify Resend credential and sender domain, Turnstile challenge, and a specifically approved test address. Provider mappings must be verified for the canonical editorial scope; do not create contacts merely to suppress them.
- Resend topic-specific drafts use executeTopicBoundResendDraft and an independently verified inert template with matching topic, segment, sender and literal template content. Legacy unscoped draft execution is not a marketing-delivery authorization.
- FCR's registered PostgreSQL decision migration, authenticated decision creation, signing key and public verification key must be independently verified. Draft grants cannot authorize sends.
- Production marketing requires verified consent, provider account/scope bindings, real suppression synchronization, reconciliation, explicit send authority and readback. No campaign sending is authorized by this contract.

## Release and rollback

Require exact-head CI, human founder release approval, verified public routing, browser proof, privacy disclosure, and a separate capture activation approval. Do not enable capture merely because the build is green.

If readiness fails, disable capture immediately. Preserve v2 confirmation and cancellation routes, keys, records and suppression jobs. Never revert to an older runtime that cannot handle existing v2 cancellation links after any v2 signup. For a pre-capture rollback with verified zero v2 records, restore the last approved disabled version. No database deletion or reset.

The public route proof is read-only and expects disabled capture; do not convert failures to success.

## Suppression scheduling

The encrypted Worker includes a bounded scheduled handler. SUPPRESSION_LIVE defaults to false; no cron is configured by this template. Enable only after verified canonical provider scope bindings, credentials, key sentinel, contact mappings and suppression readback are ready. Configure EDITORIAL_MAILCHIMP_LIST_ID, EDITORIAL_MAILCHIMP_SERVER, EDITORIAL_RESEND_TOPIC_ID and EDITORIAL_BEEHIIV_PUBLICATION_ID as server-owned scope bindings, and the corresponding provider credentials as secrets. The handler processes at most two mapped pending jobs per provider per invocation, never creates contacts, and leaves ambiguous claims in needs_review. A disabled capture flag must not be used to disable a separately authorized suppression schedule. Missing config or ambiguous outcomes require operator review; no retry of uncertain mutations.

## AI Field Note (disabled release candidate)

See [Field Note release contract](FIELD-NOTE.md). Do not enable sync or add Notes routes during audience release; the frontend origin and provider scope require independent verification.
