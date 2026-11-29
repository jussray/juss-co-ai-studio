# The Edit — deployment contract

The Edit is part of Juss & Co at https://www.jussco.company/. GitHub owns source; Cloudflare owns execution and storage. No Lovable dependency is required for this Worker.

## Reproduce the existing disabled deployments

Copy wrangler.template.json to an untracked local configuration in this directory. Replace both database placeholders with independently read-back D1 identifiers, verify they differ, and replace both release placeholders with the exact CI-approved commit SHA. Never commit credentials or local configuration containing them.

Apply the idempotent migration to the matching environment only, then use the authenticated, reviewed Wrangler deployment path. Keep CAPTURE_LIVE false in both environments. The production route must remain limited to www.jussco.company/api/audience/*. Preserve unrelated routes. No deployment is authorized by this template alone.

The database migration is the current runtime SCHEMA snapshot. Compare it against the deployed schema before applying. Preserve historical rows and cancellation links.

## Required before capture

- Verified production Turnstile site key and server secret scoped to www.jussco.company and editorial_signup.
- Verified Resend sender and server-side credential, production delivery receipt and explicit test-recipient consent.
- Approved public website candidate, privacy disclosures, confirmation/unsubscribe page browser proof, exact release SHA.
- Successful public HTTP readback and isolated live-confirmation test. Separate approval to enable capture.
- Mailchimp, Beehiiv and Resend marketing delivery remain disabled until adapters, audience consent, suppression sync and campaign approval are verified.

## Rollback

Disable capture immediately if readiness fails. Use the last approved Worker version; preserve the database and cancellation paths. Never reset, drop or overwrite subscriber data.

The public route probe is read-only, does not subscribe or send mail, and expects the current disabled-release contract. Its failure must not be converted to success.
