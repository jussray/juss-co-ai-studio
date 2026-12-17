# Studio private Worker staging

The manual deployment lane targets only the dedicated
`jussray-juss-co-ai-studio-staging` Worker on workers.dev. It never changes
DNS, Notes routing, or production workflow configuration. It runs the local
schema rehearsal and exact-main CI receipt checks before upload. This is a
read-only hosted staging preview, not a live-data migration or auth/provider proof.

Before enabling it, the owner must configure a **protected** GitHub
environment named `studio-staging` limited to main, required reviewers, and
self-review prevention. Keep credentials environment-scoped, not repository-wide.
New manual workflows require default-branch registration before dispatch; that
source merge has its own normal review and release implications.

- Provision or designate an empty, owner-controlled **AI Studio staging** Supabase
  project. Rehearse then apply only the Studio Drizzle migrations to it, seed
  no production records, and record its non-secret ref. Never reuse another app's
  backend or the Lovable production project.
- Set environment variables `STUDIO_STAGING_CLOUDFLARE_ACCOUNT_ID` and
  `STUDIO_STAGING_SUPABASE_PROJECT_REF`. Set the four staging-named secrets from
  the deployment workflow: Cloudflare token, Supabase publishable and secret
  keys, and a random 64-character lowercase hexadecimal access token.
  Keep the Cloudflare token narrowly permissioned to Workers (no DNS); prefer a
  separate account from production where available.
- The Supabase secret key is used only to check the synthetic schema in CI and is
  never installed in the staging Worker. No GitHub webhook, admin, Ghost,
  Beehiiv, Lovable, or Resend credential is installed.
- The Worker requires the staging header on every asset and page, sends no
  cacheable responses, and rejects write methods/API routes. Verify the anonymous
  denial and authenticated exact SHA through the manual run. The token is only
  for the authorized staging witness, not a public share link or browser login.
- A later, separately scoped full app staging lane should establish actual
  Supabase Auth, a browser-capable access boundary, two-user RLS/session tests,
  and isolated delivery sinks before enabling any server actions.
