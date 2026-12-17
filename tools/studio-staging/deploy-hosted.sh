#!/usr/bin/env bash
set -euo pipefail
die() { printf '::error::%s\n' "$1" >&2; exit 1; }
[[ "$GITHUB_REF" == refs/heads/main && "$GITHUB_EVENT_NAME" == workflow_dispatch ]] || die 'Manual main dispatch required'
[[ "$(git rev-parse HEAD)" == "$GITHUB_SHA" ]] || die 'Exact checkout required'
[[ "$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq .object.sha)" == "$GITHUB_SHA" ]] || die 'Main changed after verification'
[[ "${CLOUDFLARE_ACCOUNT_ID:-}" =~ ^[a-f0-9]{32}$ && -n "${CLOUDFLARE_API_TOKEN:-}" ]] || die 'Missing staging Cloudflare configuration'
[[ "${STUDIO_STAGING_SUPABASE_PROJECT_REF:-}" =~ ^[a-z]{20}$ ]] || die 'Missing staging Supabase project ref'
[[ "$STUDIO_STAGING_SUPABASE_PROJECT_REF" != fcqcjfpycgdvacareqnl ]] || die 'Lovable production backend is forbidden'
[[ "${STUDIO_STAGING_SUPABASE_PUBLISHABLE_KEY:-}" == sb_publishable_* ]] || die 'Missing staging publishable key'
[[ "${STUDIO_STAGING_SUPABASE_SECRET_KEY:-}" == sb_secret_* ]] || die 'Missing staging secret key'
[[ "${STUDIO_STAGING_ACCESS_TOKEN:-}" =~ ^[a-f0-9]{64}$ ]] || die 'Missing staging access token'
cfg=.output/server/wrangler.staging.json
jq -e '.name == "jussray-juss-co-ai-studio-staging" and .main == "stage-entry.mjs" and .workers_dev == true and .preview_urls == false and .assets.run_worker_first == true and (has("routes") or has("route") or has("account_id") or has("env") or has("vars") | not)' "$cfg" >/dev/null || die 'Package must target isolated staging Worker'
umask 077
scratch="$(mktemp -d "$RUNNER_TEMP/studio-stage.XXXXXX")"
trap 'rm -rf "$scratch"' EXIT
export STAGING_SUPABASE_URL="https://$STUDIO_STAGING_SUPABASE_PROJECT_REF.supabase.co"
# Secure cURL config files keep headers out of argv; never print responses containing DB data.
node --input-type=module - "$scratch" <<'NODE'
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const dir = process.argv[2];
const e = process.env;
const header = (name, value) => "header = " + JSON.stringify(name + ": " + value) + "\n";
const write = (file, body) => writeFileSync(join(dir, file), body, { mode: 0o600 });
write("db", header("apikey", e.STUDIO_STAGING_SUPABASE_SECRET_KEY));
write("cloud", header("Authorization", "Bearer " + e.CLOUDFLARE_API_TOKEN));
write("http", header("X-Studio-Staging-Access", e.STUDIO_STAGING_ACCESS_TOKEN));
write("worker.json", JSON.stringify({
  SUPABASE_URL: e.STAGING_SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY: e.STUDIO_STAGING_SUPABASE_PUBLISHABLE_KEY,
  STUDIO_STAGING_ACCESS_TOKEN: e.STUDIO_STAGING_ACCESS_TOKEN,
}));
NODE
# Verify the destination already has the expected schema. This step does not migrate data.
curl --disable --fail --silent --show-error --max-time 20 --config "$scratch/db" "$STAGING_SUPABASE_URL/rest/v1/editorial_settings?select=id&id=eq.true" \
  | jq -e '. == [{"id":true}]' >/dev/null || die 'Staging database schema/credential proof failed'
# Refuse to take over an existing custom domain attachment for the staging service.
cloud="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/workers"
curl --disable --fail --silent --show-error --max-time 20 --config "$scratch/cloud" "$cloud/domains?service=jussray-juss-co-ai-studio-staging" \
  | jq -e '.success == true and (.result | type == "array" and length == 0)' >/dev/null || die 'Staging Worker custom-domain proof failed'
subdomain="$(curl --disable --fail --silent --show-error --max-time 20 --config "$scratch/cloud" "$cloud/subdomain" \
  | jq -er '.result.subdomain | select(test("^[a-z0-9][a-z0-9-]{0,62}$"))')"
target="https://jussray-juss-co-ai-studio-staging.$subdomain.workers.dev"
cli="$RUNNER_TEMP/studio-staging-wrangler/node_modules/.bin/wrangler"
# Last source check immediately before dispatch. Staging only; no DNS or custom routes.
[[ "$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq .object.sha)" == "$GITHUB_SHA" ]] || die 'Main changed before upload'
"$cli" deploy --config "$cfg" --secrets-file "$scratch/worker.json"
for path in / /dash /studio-staging-release.json /favicon.ico; do
  status="$(curl --disable --silent --show-error --max-time 20 -o /dev/null -w '%{http_code}' "$target$path")"
  [[ "$status" == 404 ]] || die 'Unauthenticated staging read did not fail closed'
done
curl --disable --fail --silent --show-error --max-time 20 --config "$scratch/http" "$target/studio-staging-release.json" \
  | jq -e --arg sha "$GITHUB_SHA" '.service == "jussray-juss-co-ai-studio-staging" and .source_sha == $sha' >/dev/null
# Never follow redirects with the staging credential. Accept only the canonical same-host dashboard.
code="$(curl --disable --silent --show-error --max-time 20 --config "$scratch/http" \
  --dump-header "$scratch/headers" --output /dev/null --write-out '%{http_code}' "$target/")"
location="$(awk 'tolower($1) == "location:" { sub(/^[^:]+:[[:space:]]*/, ""); sub(/\r$/, ""); print }' "$scratch/headers")"
[[ "$code" == 307 && ( "$location" == /dash || "$location" == "$target/dash" ) ]] || die 'Staging root did not redirect to its own dashboard'
curl --disable --fail --silent --show-error --max-time 20 --config "$scratch/http" "$target/dash" --output "$scratch/home"
grep -q 'Ideas into AI' "$scratch/home"
curl --disable --fail --silent --show-error --max-time 20 --config "$scratch/http" "$target/favicon.ico" --output "$scratch/favicon"
[[ -s "$scratch/favicon" ]] || die 'Authenticated staging asset is missing'
printf 'Verified staging Worker source: %s. Database schema checked separately; sign-in and provider writes not verified.\n' "$GITHUB_SHA" >> "$GITHUB_STEP_SUMMARY"
