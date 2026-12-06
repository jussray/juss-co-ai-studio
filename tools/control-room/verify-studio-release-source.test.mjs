import assert from "node:assert/strict";
import test from "node:test";
import { verifyStudioReleaseSource } from "./verify-studio-release-source.mjs";

const repo = "jussray/juss-co-ai-studio";
const sha = "a".repeat(40);

function fixture(mode) {
  const run = {
    id: 123,
    run_attempt: 2,
    workflow_id: 433423013,
    path: ".github/workflows/studio-verification.yml",
    event: "push",
    head_branch: "main",
    head_sha: sha,
    repository: { full_name: repo },
    head_repository: { full_name: repo },
    status: "completed",
    conclusion: "success",
  };
  const job = {
    id: 456,
    run_id: 123,
    run_attempt: 2,
    name: "verify",
    head_sha: sha,
    status: "completed",
    conclusion: "success",
    steps: [
      "Verify exact source checkout",
      "Exact-head receipt contract",
      "Audience persistence and provider reference tests",
      "Unit and routing tests",
      "TypeScript",
      "Production build",
      "Lint",
      "Retain sanitized exact-head CI receipt",
      "Upload attempt-specific CI evidence",
    ].map((name) => ({ name, status: "completed", conclusion: "success" })),
  };
  if (mode === "wrong workflow") run.workflow_id++;
  if (mode === "pull request") run.event = "pull_request";
  if (mode === "wrong commit") run.head_sha = "b".repeat(40);
  if (mode === "wrong repository") run.head_repository.full_name = "other/studio";
  if (mode === "rerun queued") Object.assign(run, { status: "queued", conclusion: null });
  if (mode === "wrong attempt") job.run_attempt = 1;
  if (mode === "skip") job.steps.at(-1).conclusion = "skipped";
  if (mode === "duplicate step") job.steps.push(job.steps[0]);
  const receiptStep = job.steps.find(
    (step) => step.name === "Retain sanitized exact-head CI receipt",
  );
  if (mode === "receipt skipped") receiptStep.conclusion = "skipped";
  if (mode === "receipt failed") receiptStep.conclusion = "failure";
  if (mode === "receipt missing") job.steps = job.steps.filter((step) => step !== receiptStep);
  if (mode === "receipt duplicated") job.steps.push({ ...receiptStep });

  let refs = 0;
  const read = async (path) => {
    if (path.endsWith("/git/ref/heads/main")) {
      refs++;
      return {
        ref: "refs/heads/main",
        object: {
          sha: mode === "moving main" && refs > 1 ? "b".repeat(40) : sha,
        },
      };
    }
    if (path.includes("/workflows/433423013/runs?branch=main&event=push&head_sha=" + sha)) {
      return {
        total_count: mode === "ambiguous runs" ? 2 : 1,
        workflow_runs: [run],
      };
    }
    if (path.endsWith("/runs/123/attempts/2/jobs?per_page=2")) {
      return { total_count: mode === "ambiguous jobs" ? 2 : 1, jobs: [job] };
    }
    if (path.endsWith("/runs/123/artifacts?per_page=100")) {
      const artifact = {
        id: 789,
        name: "studio-ci-" + sha + "-123-2",
        size_in_bytes: 465,
        expired: false,
        workflow_run: {
          id: 123,
          repository_id: 1475057935,
          head_repository_id: 1475057935,
          head_branch: "main",
          head_sha: sha,
        },
      };
      if (mode === "missing artifact") return { total_count: 0, artifacts: [] };
      if (mode === "expired artifact") artifact.expired = true;
      if (mode === "wrong artifact attempt") artifact.name = "studio-ci-" + sha + "-123-1";
      if (mode === "wrong artifact sha") artifact.workflow_run.head_sha = "b".repeat(40);
      if (mode === "empty artifact") artifact.size_in_bytes = 0;
      if (mode === "duplicate artifact")
        return { total_count: 2, artifacts: [artifact, { ...artifact, id: 790 }] };
      return { total_count: 1, artifacts: [artifact] };
    }
    if (path.endsWith("/runs/123")) return { ...run, run_attempt: mode === "new attempt" ? 3 : 2 };
    throw new Error("UNEXPECTED_READ");
  };
  return { repo, sha, read };
}

test("accepts exactly the canonical complete main attempt", async () => {
  assert.deepEqual(await verifyStudioReleaseSource(fixture()), {
    sourceSha: sha,
    runId: 123,
    runAttempt: 2,
    jobId: 456,
  });
});

for (const [mode, error] of Object.entries({
  "wrong workflow": "CANONICAL_STUDIO_RUN_NOT_PROVEN",
  "pull request": "CANONICAL_STUDIO_RUN_NOT_PROVEN",
  "wrong commit": "CANONICAL_STUDIO_RUN_NOT_PROVEN",
  "wrong repository": "CANONICAL_STUDIO_RUN_NOT_PROVEN",
  "rerun queued": "CANONICAL_STUDIO_RUN_NOT_PROVEN",
  "ambiguous runs": "CANONICAL_STUDIO_RUN_NOT_PROVEN",
  "ambiguous jobs": "EXACT_STUDIO_ATTEMPT_NOT_PROVEN",
  "wrong attempt": "EXACT_STUDIO_ATTEMPT_NOT_PROVEN",
  skip: "REQUIRED_STUDIO_STEP_NOT_PROVEN",
  "duplicate step": "REQUIRED_STUDIO_STEP_NOT_PROVEN",
  "receipt skipped": "REQUIRED_STUDIO_STEP_NOT_PROVEN",
  "receipt failed": "REQUIRED_STUDIO_STEP_NOT_PROVEN",
  "receipt missing": "REQUIRED_STUDIO_STEP_NOT_PROVEN",
  "receipt duplicated": "REQUIRED_STUDIO_STEP_NOT_PROVEN",
  "missing artifact": "STUDIO_ARTIFACT_NOT_PROVEN",
  "expired artifact": "STUDIO_ARTIFACT_NOT_PROVEN",
  "wrong artifact attempt": "STUDIO_ARTIFACT_NOT_PROVEN",
  "wrong artifact sha": "STUDIO_ARTIFACT_NOT_PROVEN",
  "empty artifact": "STUDIO_ARTIFACT_NOT_PROVEN",
  "duplicate artifact": "STUDIO_ARTIFACT_NOT_PROVEN",
  "new attempt": "STUDIO_ATTEMPT_CHANGED",
  "moving main": "STALE_MAIN",
})) {
  test("rejects " + mode, async () => {
    await assert.rejects(verifyStudioReleaseSource(fixture(mode)), new RegExp(error));
  });
}
