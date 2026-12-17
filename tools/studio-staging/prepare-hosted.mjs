import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
export function configureStaging(source) {
  if (
    source.name !== "jussray-juss-co-ai-studio" ||
    source.main !== "index.mjs" ||
    source.assets?.binding !== "ASSETS" ||
    source.assets?.directory !== "../public" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(source.compatibility_date) ||
    source.no_bundle !== true
  ) {
    throw new Error("Unexpected Nitro output configuration");
  }
  // Reconstruct rather than copy: no production routes, account, bindings, vars or custom domains.
  return {
    name: "jussray-juss-co-ai-studio-staging",
    main: "stage-entry.mjs",
    compatibility_date: source.compatibility_date,
    compatibility_flags: ["nodejs_compat"],
    assets: {
      binding: "ASSETS",
      directory: "../public",
      run_worker_first: true,
    },
    no_bundle: true,
    rules: [{ type: "ESModule", globs: ["**/*.mjs", "**/*.js"] }],
    workers_dev: true,
    preview_urls: false,
    keep_vars: false,
  };
}
function main() {
  const expected = process.argv[2] ?? "";
  if (!/^[a-f0-9]{40}$/.test(expected))
    throw new Error("Expected exact source SHA");
  const server = resolve(".output/server");
  const input = JSON.parse(
    readFileSync(resolve(server, "wrangler.json"), "utf8"),
  );
  const config = configureStaging(input);
  if (
    !existsSync(resolve(server, "index.mjs")) ||
    !existsSync(resolve(server, "../public"))
  ) {
    throw new Error("Missing built module or assets");
  }
  copyFileSync(
    new URL("./stage-access.mjs", import.meta.url),
    resolve(server, "stage-access.mjs"),
  );
  writeFileSync(
    resolve(server, "stage-entry.mjs"),
    "import studio from './index.mjs';\nimport { createStagingHandler } from './stage-access.mjs';\nexport default createStagingHandler(studio, " +
      JSON.stringify(expected) +
      ");\n",
  );
  writeFileSync(
    resolve(server, "wrangler.staging.json"),
    JSON.stringify(config, null, 2) + "\n",
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
