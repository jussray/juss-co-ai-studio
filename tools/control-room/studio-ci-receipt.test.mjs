import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { buildStudioReceipt, LANES } from "./studio-ci-receipt.mjs";

const SHA = "a".repeat(40);
const base = {
  GITHUB_REPOSITORY: "jussray/juss-co-ai-studio",
  GITHUB_RUN_ID: "123",
  GITHUB_RUN_ATTEMPT: "2",
  EXPECTED_SHA: SHA,
  OBSERVED_SHA: SHA,
  ...Object.fromEntries(LANES.map((lane) => [`CI_${lane.toUpperCase()}`, "success"])),
};

test("all required CI lanes pass only for exact source identity, without release authority", () => {
  const r = buildStudioReceipt(base);
  assert.equal(r.state, "passed");
  assert.equal(r.exactHead, true);
  assert.equal(r.runAttempt, "2");
  assert.equal(r.runtimeVerified, false);
  assert.equal(r.deploymentVerified, false);
  assert.equal(r.mergeAuthorized, false);
});

test("failure, cancellation, skip and unknown each block the receipt", () => {
  for (const outcome of ["failure", "cancelled", "skipped", "", "PRIVATE_MARKER"]) {
    const r = buildStudioReceipt({ ...base, CI_UNIT: outcome });
    assert.equal(r.state, "blocked");
    assert.equal(
      r.lanes.unit,
      ["failure", "cancelled", "skipped"].includes(outcome) ? outcome : "unknown",
    );
    assert.doesNotMatch(JSON.stringify(r), /PRIVATE_MARKER/);
  }
});

test("rejects stale or absent source identity and malformed run metadata", () => {
  for (const patch of [
    { OBSERVED_SHA: "b".repeat(40) },
    { OBSERVED_SHA: "" },
    { EXPECTED_SHA: "PRIVATE_MARKER" },
    { GITHUB_REPOSITORY: "other/repo" },
    { GITHUB_RUN_ID: "PRIVATE_MARKER" },
    { GITHUB_RUN_ATTEMPT: "0" },
  ]) {
    const r = buildStudioReceipt({ ...base, ...patch });
    assert.equal(r.state, "blocked");
    assert.doesNotMatch(JSON.stringify(r), /PRIVATE_MARKER|other\/repo/);
  }
});

test("retains attempt identity and never copies unrelated environment values", () => {
  const r = buildStudioReceipt({ ...base, UNRELATED: "PRIVATE_MARKER", CI_LINT: "failure" });
  assert.equal(r.runId, "123");
  assert.equal(r.runAttempt, "2");
  assert.equal(r.lanes.lint, "failure");
  assert.doesNotMatch(JSON.stringify(r), /PRIVATE_MARKER|UNRELATED/);
});

test("all-zero placeholder SHA never establishes exact source identity", () => {
  const zero = "0".repeat(40);
  for (const patch of [
    { EXPECTED_SHA: zero, OBSERVED_SHA: zero },
    { EXPECTED_SHA: zero },
    { OBSERVED_SHA: zero },
  ]) {
    const receipt = buildStudioReceipt({ ...base, ...patch });
    assert.equal(receipt.state, "blocked");
    assert.equal(receipt.exactHead, false);
    assert.notEqual(receipt.expectedSha, zero);
    assert.notEqual(receipt.observedSha, zero);
  }
});

test("Studio editorial proof follows every main and PR head without losing the pinned FCR witness", () => {
  const workflow = readFileSync(
    new URL("../../.github/workflows/editorial-cross-repository-proof.yml", import.meta.url),
    "utf8",
  );
  const trigger = workflow.slice(workflow.indexOf("on:\n"), workflow.indexOf("permissions:"));
  assert.match(trigger, /pull_request:\n    branches: \[main\]/);
  assert.match(
    trigger,
    /push:\n    branches: \[main, build\/audience-publishing-persistence-proof, 'feat\/notes-editorial-batch-20261209'\]/,
  );
  assert.doesNotMatch(trigger, /paths:/);
  assert.ok(workflow.includes("ref: ${{ github.event.pull_request.head.sha || github.sha }}"));
  assert.ok(
    workflow.includes(
      "EXPECTED_STUDIO_SHA: ${{ github.event.pull_request.head.sha || github.sha }}",
    ),
  );
  assert.ok(workflow.includes('test "$(git rev-parse HEAD)" = "$EXPECTED_STUDIO_SHA"'));
  assert.ok(workflow.includes('test "$(git -C .proof-fcr rev-parse HEAD)" = "$EXPECTED_FCR_SHA"'));
  assert.ok(
    workflow.includes(
      "node --test tools/publishing-audience-reference/integration/editorial-e2e.test.mjs",
    ),
  );
  assert.equal((workflow.match(/persist-credentials: false/g) || []).length, 2);
  assert.match(workflow, /permissions:\n  contents: read/);
});

test("FCR checkout and expected revision are the same immutable commit", () => {
  const workflow = readFileSync(
    new URL("../../.github/workflows/editorial-cross-repository-proof.yml", import.meta.url),
    "utf8",
  );
  const checkout = workflow.match(
    /repository: jussray\/founder-control-room\n\s+ref: '([a-f0-9]{40})'/,
  );
  const expected = workflow.match(/EXPECTED_FCR_SHA: '([a-f0-9]{40})'/);
  assert.ok(checkout && expected, "both FCR revision bindings must be immutable full SHAs");
  assert.equal(checkout[1], expected[1]);
  assert.notEqual(expected[1], "0".repeat(40));
});
