import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

const filter = fileURLToPath(new URL("../studio-deploy/notes-domain-mode.jq", import.meta.url));
const notes = {
  hostname: "notes.jussco.company",
  service: "jussray-juss-co-ai-studio",
};

for (const [name, input, expected] of [
  ["no binding", { success: true, result: [] }, "preview-only"],
  ["exact binding", { success: true, result: [notes] }, "attached"],
  ["failed provider read", { success: false, result: [] }, null],
  ["malformed result", { success: true, result: null }, null],
  ["wrong hostname", { success: true, result: [{ ...notes, hostname: "other.example" }] }, null],
  ["other worker", { success: true, result: [{ ...notes, service: "other" }] }, null],
  ["ambiguous bindings", { success: true, result: [notes, notes] }, null],
]) {
  test("Notes route: " + name, () => {
    const result = spawnSync("jq", ["-er", "-f", filter], {
      input: JSON.stringify(input),
      encoding: "utf8",
    });
    assert.ifError(result.error);
    if (expected === null) {
      assert.notEqual(result.status, 0);
      assert.equal(result.stdout, "");
    } else {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), expected);
    }
  });
}

test("automatic production release is restricted to a verified same-repository main push", () => {
  const workflow = readFileSync(
    new URL("../../.github/workflows/studio-cloudflare-deployment.yml", import.meta.url),
    "utf8",
  );
  assert.match(
    workflow,
    /workflow_run:\s+workflows: \["Studio verification"\]\s+types: \[completed\]\s+branches: \[main\]/,
  );
  const deployment = workflow.split("\n  deploy:\n")[1];
  assert.ok(deployment);
  for (const guard of [
    "github.event.workflow_run.conclusion == 'success'",
    "github.event.workflow_run.event == 'push'",
    "github.event.workflow_run.head_branch == 'main'",
    "github.event.workflow_run.head_repository.full_name == github.repository",
    "github.event.workflow_run.repository.full_name == github.repository",
    "github.event.workflow_run.head_sha == github.sha",
    "github.ref == 'refs/heads/main'",
    "environment: studio-production",
    "verify-studio-release-source.mjs",
  ]) {
    assert.ok(deployment.includes(guard), "missing deployment guard: " + guard);
  }
  assert.ok(deployment.includes('[[ "$(git rev-parse HEAD)" == "$EXPECTED_SHA" ]]'));
  assert.ok(deployment.includes('[[ "$EXPECTED_SHA" == "$GITHUB_SHA" ]]'));
});

const workerUrlFilter = fileURLToPath(
  new URL("../studio-deploy/workers-dev-url.jq", import.meta.url),
);
const expectedWorkerUrl = "https://jussray-juss-co-ai-studio.fixture-account.workers.dev";
const provider = { success: true, result: { subdomain: "fixture-account" } };

for (const [name, input, configured, expected] of [
  ["derives missing variable from account", provider, "", expectedWorkerUrl],
  ["accepts an exact configured assertion", provider, expectedWorkerUrl, expectedWorkerUrl],
  [
    "rejects cross-account overrides",
    provider,
    expectedWorkerUrl.replace("fixture-account", "other"),
    null,
  ],
  ["rejects provider errors", { ...provider, success: false }, "", null],
  ["rejects absent subdomains", { success: true, result: {} }, "", null],
  [
    "rejects multi-label responses",
    { success: true, result: { subdomain: "evil.example" } },
    "",
    null,
  ],
  [
    "rejects trailing newline",
    { success: true, result: { subdomain: "fixture-account\n" } },
    "",
    null,
  ],
]) {
  test("Worker verification URL: " + name, () => {
    const result = spawnSync(
      "jq",
      ["-er", "--arg", "configured", configured, "-f", workerUrlFilter],
      {
        input: JSON.stringify(input),
        encoding: "utf8",
      },
    );
    assert.ifError(result.error);
    if (expected === null) {
      assert.notEqual(result.status, 0);
      assert.equal(result.stdout, "");
    } else {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), expected);
    }
  });
}
