import test from "node:test";
import assert from "node:assert/strict";
import { configureStaging } from "./prepare-hosted.mjs";
import { createStagingHandler } from "./stage-access.mjs";

const config = {
  name: "jussray-juss-co-ai-studio",
  main: "index.mjs",
  compatibility_date: "2026-12-13",
  no_bundle: true,
  assets: { binding: "ASSETS", directory: "../public" },
};
const secret = "a1".repeat(32),
  sha = "b1".repeat(20);
let calls = 0;
const studio = {
  async fetch(request) {
    calls++;
    assert.equal(request.headers.has("X-Studio-Staging-Access"), false);
    return new Response("Juss", { headers: { "Set-Cookie": "sample=1" } });
  },
};
const handler = createStagingHandler(studio, sha);
function req(path, value, method = "GET", key = secret) {
  return handler.fetch(
    new Request("https://preview.example.invalid" + path, {
      method,
      headers: value ? { "X-Studio-Staging-Access": value } : {},
    }),
    { STUDIO_STAGING_ACCESS_TOKEN: key },
  );
}
test("generated config cannot inherit production routes or bindings", () => {
  const staged = configureStaging({
    ...config,
    routes: ["a"],
    account_id: "b",
    kv_namespaces: ["c"],
    vars: { prod: true },
  });
  assert.equal(staged.name, "jussray-juss-co-ai-studio-staging");
  assert.equal(staged.workers_dev, true);
  assert.equal(staged.preview_urls, false);
  assert.equal(staged.assets.run_worker_first, true);
  for (const key of ["routes", "route", "account_id", "kv_namespaces", "vars"])
    assert.equal(key in staged, false);
  assert.throws(() => configureStaging({ ...config, main: "../other" }));
});
test("no credential or mismatch denies home, marker and assets without invoking Studio", async () => {
  const before = calls;
  for (const path of ["/", "/studio-staging-release.json", "/assets/test.js"]) {
    for (const value of ["", secret.slice(0, 63), secret.replace("a", "b"), secret + "a"]) {
      assert.equal((await req(path, value)).status, 404);
    }
    assert.equal((await req(path, secret, "GET", "invalid")).status, 404);
  }
  assert.equal(calls, before);
});
test("valid auth permits read-only home and exact marker; strips cookies and caching", async () => {
  const home = await req("/", secret);
  assert.equal(await home.text(), "Juss");
  assert.equal(home.headers.get("Set-Cookie"), null);
  assert.equal(home.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await (await req("/studio-staging-release.json", secret)).json(), {
    service: "jussray-juss-co-ai-studio-staging",
    source_sha: sha,
  });
  assert.equal(await (await req("/studio-staging-release.json", secret, "HEAD")).text(), "");
});
test("authenticated write attempts, webhooks and server actions are blocked", async () => {
  const before = calls;
  for (const [path, method] of [
    ["/", "POST"],
    ["/api/public/github-webhook", "GET"],
    ["/_serverFn/identifier", "GET"],
    ["/lab", "DELETE"],
  ]) {
    assert.equal((await req(path, secret, method)).status, 404);
  }
  assert.equal(calls, before);
});
test("staging access token stays at the boundary, not in Studio bindings", async () => {
  const assets = { fetch() {} };
  const upstream = { ASSETS: assets, SUPABASE_URL: "https://stage.example.invalid" };
  const env = { ...upstream, STUDIO_STAGING_ACCESS_TOKEN: secret };
  const ctx = { waitUntil() {} };
  let forwarded = 0;
  const isolated = createStagingHandler(
    {
      async fetch(request, studioEnv, studioCtx) {
        forwarded++;
        assert.equal(
          request.headers.has("X-Studio-Staging-Access"),
          false,
        );
        assert.equal(
          "STUDIO_STAGING_ACCESS_TOKEN" in studioEnv,
          false,
        );
        assert.deepEqual(studioEnv, upstream);
        assert.equal(studioEnv.ASSETS, assets);
        assert.equal(studioCtx, ctx);
        return new Response("Studio");
      },
    },
    sha,
  );

  const response = await isolated.fetch(
    new Request("https://preview.example.invalid/", {
      headers: { "X-Studio-Staging-Access": secret },
    }),
    env,
    ctx,
  );
  assert.equal(response.status, 200);
  assert.equal(forwarded, 1);
  assert.deepEqual(env, { ...upstream, STUDIO_STAGING_ACCESS_TOKEN: secret });
});
