# Studio Cloudflare release runbook

The Studio is a server-rendered Nitro Cloudflare module. Its dedicated target is
`jussray-juss-co-ai-studio`, never the existing `jussray` Worker or the apex/www site.

## Release gates

1. Require Studio verification and Cloudflare dry-run CI on the exact PR head.
2. Merge only when required checks pass. The deployment preflight requires the canonical
   Studio push run for the exact main SHA, its current successful attempt, and its CI evidence upload.
3. Configure the GitHub environment `studio-production` with deployment approval and main-only rules.
   Set `STUDIO_CLOUDFLARE_ACCOUNT_ID`. The protected job reads the account’s
   Workers subdomain before deployment to derive the exact dedicated Worker URL.
   If set, `STUDIO_WORKERS_DEV_URL` must match that provider-derived URL. An
   unreadable subdomain or mismatch stops release before deployment.
   Set environment secret `STUDIO_CLOUDFLARE_API_TOKEN` with minimum required Worker deployment,
   assets and domain-read permissions, and server runtime secrets `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `LAB_ADMIN_TOKEN`, and `GITHUB_WEBHOOK_SECRET` for the correct existing Studio project.
   Optional Ghost and Lovable gateway secrets must come from their authorized owner.
   Never copy credentials from another project, print them, or commit them.
4. A successful canonical Studio verification push run on current `main` automatically
   starts Studio Cloudflare deployment. Failed, fork, pull-request, manual-verification and
   stale-source runs cannot start production. Manual deployment dispatch remains available
   with the verified full SHA. The production environment approval and exact-head preflight
   still apply to both paths. It rebuilds, dry-runs, publishes only the dedicated Worker and verifies the release JSON,
   home and lab routes. Initial deployment does not attach any custom domain.
   If the dedicated Worker does not yet exist and Notes has no custom-domain binding,
   verify the first release on the dedicated workers.dev address. A Notes 503 or a TXT
   verification record is not a deployment receipt. Do not replace a shared wildcard route
   or remove a TXT record to create the attachment.
   Do not treat a failed smoke check as a verified release; inspect and roll back if needed.
5. Only after successful smoke checks, verify that notes.jussco.company has no conflicting
   DNS, Worker custom domain or route, attach it to the dedicated Worker in Cloudflare,
   and verify HTTPS, the same exact release JSON, home and lab. Test webhook rejection and
   authenticated lab behavior using approved test credentials without creating public drafts.
   Record deployment/version ID, SHA, domain and test receipts. An ambiguous or mismatched
   custom-domain API result blocks the deployment; a successful preview-only deployment
   must not turn the Notes hostname green.

The release JSON identifies the build source; it does not prove integrations are functional.
This workflow does not activate checkout, newsletter capture, AI guide, scheduled publishing,
or changes to existing provider gates. Do not overwrite unrelated DNS or Workers.
