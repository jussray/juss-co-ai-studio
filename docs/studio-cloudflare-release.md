# Studio Cloudflare release runbook

The Studio is a server-rendered Nitro Cloudflare module. Its dedicated target is
`jussray-juss-co-ai-studio`, never the existing `jussray` Worker or the apex/www site.

## Release gates

1. Require Studio verification and Cloudflare dry-run CI on the exact PR head.
2. Merge only when required checks pass. Verify the exact main SHA again.
3. Configure the GitHub environment `studio-production` with deployment approval and main-only rules.
   Set environment variables `STUDIO_CLOUDFLARE_ACCOUNT_ID` and
   `STUDIO_WORKERS_DEV_URL` (the existing account's dedicated Worker URL).
   Set environment secret `STUDIO_CLOUDFLARE_API_TOKEN` with minimum required Worker deployment,
   assets and domain-read permissions, and server runtime secrets `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `LAB_ADMIN_TOKEN`, and `GITHUB_WEBHOOK_SECRET` for the correct existing Studio project.
   Optional Ghost and Lovable gateway secrets must come from their authorized owner.
   Never copy credentials from another project, print them, or commit them.
4. Dispatch Studio Cloudflare deployment from main with the verified full SHA.
   It rebuilds, dry-runs, publishes only the dedicated Worker and verifies the release JSON,
   home and lab routes. Initial deployment does not attach any custom domain.
   Do not treat a failed smoke check as a verified release; inspect and roll back if needed.
5. Only after successful smoke checks, verify that notes.jussco.company has no conflicting
   DNS, Worker custom domain or route, attach it to the dedicated Worker in Cloudflare,
   and verify HTTPS, the same exact release JSON, home and lab. Test webhook rejection and
   authenticated lab behavior using approved test credentials without creating public drafts.
   Record deployment/version ID, SHA, domain and test receipts.

The release JSON identifies the build source; it does not prove integrations are functional.
This workflow does not activate checkout, newsletter capture, AI guide, scheduled publishing,
or changes to existing provider gates. Do not overwrite unrelated DNS or Workers.
