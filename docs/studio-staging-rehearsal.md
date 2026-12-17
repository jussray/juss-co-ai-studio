# AI Studio staging schema rehearsal

This manual GitHub workflow runs the checked-in Studio Drizzle journal against an
in-memory PostgreSQL runtime. It has no deployment job, environment, production
secrets, provider calls, or remote database input. Run from the repo root:

```sh
npm ci --prefix tools/studio-staging --ignore-scripts --no-audit --no-fund
node tools/studio-staging/rehearse.mjs
```

It seeds only synthetic fixtures. This is schema/RLS and idempotency evidence,
not proof of Supabase Auth, JWT validation, PostgREST, Cloudflare, or hosted staging.
A new manual workflow must be registered on the default branch before GitHub
can dispatch it. Source on a review branch alone is not hosted evidence.
The separate publishing reference migrations are not applied.

For an authorized hosted rehearsal, use a separate owner-controlled Supabase
project and Worker with new staging-only credentials and an isolated protected
release lane. Keep real users, auth data, custom domains, mail, webhooks,
scheduled jobs, and AI/provider calls out of this first rehearsal. Test actual
signup/sign-in and two-account isolation on the private staging host before
considering separately approved live-data export or routing.
