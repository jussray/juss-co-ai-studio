#!/usr/bin/env bash
set -euo pipefail

expected="${1:?Expected source SHA required}"
[[ "$expected" =~ ^[a-f0-9]{40}$ ]]
[[ "$(git rev-parse HEAD)" == "$expected" ]]
bun install --frozen-lockfile --ignore-scripts
bun run build

# Use the Nitro-generated module and asset configuration, not a second app entry.
node --input-type=module - "$expected" <<'NODE'
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const sha = process.argv[2];
const file = ".output/server/wrangler.json";
const config = JSON.parse(readFileSync(file, "utf8"));
const name = "jussray-juss-co-ai-studio";
if (config.name !== name) throw new Error("Unexpected generated Worker name");
if (config.route || config.routes?.length || config.env || config.account_id) {
  throw new Error("Unexpected generated routing, environment, or account");
}
if (!config.main || !existsSync(resolve(".output/server", config.main))) {
  throw new Error("Generated Worker entry is missing");
}
if (!config.assets?.directory ||
    resolve(".output/server", config.assets.directory) !== resolve(".output/public")) {
  throw new Error("Unexpected generated asset directory");
}
if (Object.keys(config.vars ?? {}).some((key) => /SECRET|TOKEN|KEY|PASSWORD/i.test(key))) {
  throw new Error("Sensitive-looking generated variable; inspect configuration");
}
config.compatibility_flags = [...new Set([...(config.compatibility_flags ?? []), "nodejs_compat"])];
config.workers_dev = true;
config.preview_urls = false;
config.keep_vars = true;
writeFileSync(file, JSON.stringify(config, null, 2) + "\n");
writeFileSync(".output/public/studio-release.json",
  JSON.stringify({ service: name, source_sha: sha }) + "\n");
NODE

# Pinned deployment CLI; installed without cloud credentials.
npm install --prefix "$RUNNER_TEMP/studio-wrangler" --no-save --no-package-lock wrangler@4.169.1
"$RUNNER_TEMP/studio-wrangler/node_modules/.bin/wrangler" deploy \
  --config .output/server/wrangler.json --dry-run --outdir "$RUNNER_TEMP/studio-dry-run"
