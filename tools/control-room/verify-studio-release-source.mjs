import { pathToFileURL } from "node:url";

const REPO = "jussray/juss-co-ai-studio";
const WORKFLOW = 433423013;
const WORKFLOW_PATH = ".github/workflows/studio-verification.yml";
const root = "/repos/" + REPO;
const requiredSteps = [
  "Verify exact source checkout",
  "Exact-head receipt contract",
  "Audience persistence and provider reference tests",
  "Unit and routing tests",
  "TypeScript",
  "Production build",
  "Lint",
  "Retain sanitized exact-head CI receipt",
  "Upload attempt-specific CI evidence",
];
const exactSha = (s) => typeof s === "string" && /^[a-f0-9]{40}$/.test(s) && !/^0+$/.test(s);
const positive = (n) => Number.isSafeInteger(n) && n > 0;
const sole = (page, list) =>
  page?.total_count === 1 && Array.isArray(page[list]) && page[list].length === 1
    ? page[list][0]
    : undefined;

export async function verifyStudioReleaseSource({ repo, sha, read }) {
  if (repo !== REPO || !exactSha(sha) || typeof read !== "function") {
    throw new Error("INVALID_RELEASE_SOURCE");
  }

  const exactMain = async () => {
    const ref = await read(root + "/git/ref/heads/main");
    if (ref?.ref !== "refs/heads/main" || ref.object?.sha !== sha) {
      throw new Error("STALE_MAIN");
    }
  };
  const canonicalRun = (run) =>
    positive(run?.id) &&
    positive(run.run_attempt) &&
    run.workflow_id === WORKFLOW &&
    run.path === WORKFLOW_PATH &&
    run.event === "push" &&
    run.head_branch === "main" &&
    run.head_sha === sha &&
    run.repository?.full_name === REPO &&
    run.head_repository?.full_name === REPO &&
    run.status === "completed" &&
    run.conclusion === "success";

  await exactMain();
  const runs = root + "/actions/workflows/" + WORKFLOW + "/runs";
  const page = await read(runs + "?branch=main&event=push&head_sha=" + sha + "&per_page=2");
  const run = sole(page, "workflow_runs");
  if (!canonicalRun(run)) throw new Error("CANONICAL_STUDIO_RUN_NOT_PROVEN");

  const runPath = root + "/actions/runs/" + run.id;
  const jobs = await read(runPath + "/attempts/" + run.run_attempt + "/jobs?per_page=2");
  const job = sole(jobs, "jobs");
  if (
    !positive(job?.id) ||
    job.name !== "verify" ||
    job.run_id !== run.id ||
    job.run_attempt !== run.run_attempt ||
    job.head_sha !== sha ||
    job.status !== "completed" ||
    job.conclusion !== "success" ||
    !Array.isArray(job.steps)
  ) {
    throw new Error("EXACT_STUDIO_ATTEMPT_NOT_PROVEN");
  }
  for (const name of requiredSteps) {
    const matches = job.steps.filter((step) => step?.name === name);
    if (
      matches.length !== 1 ||
      matches[0].status !== "completed" ||
      matches[0].conclusion !== "success"
    ) {
      throw new Error("REQUIRED_STUDIO_STEP_NOT_PROVEN");
    }
  }

  const artifacts = await read(runPath + "/artifacts?per_page=100");
  const artifactName = "studio-ci-" + sha + "-" + run.id + "-" + run.run_attempt;
  if (
    !Number.isSafeInteger(artifacts?.total_count) ||
    !Array.isArray(artifacts.artifacts) ||
    artifacts.total_count !== artifacts.artifacts.length
  ) {
    throw new Error("STUDIO_ARTIFACT_NOT_PROVEN");
  }
  const matches = artifacts.artifacts.filter((item) => item?.name === artifactName);
  const artifact = matches[0];
  if (
    matches.length !== 1 ||
    !positive(artifact?.id) ||
    !positive(artifact.size_in_bytes) ||
    artifact.expired !== false ||
    artifact.workflow_run?.id !== run.id ||
    artifact.workflow_run?.repository_id !== 1475057935 ||
    artifact.workflow_run?.head_repository_id !== 1475057935 ||
    artifact.workflow_run?.head_branch !== "main" ||
    artifact.workflow_run?.head_sha !== sha
  ) {
    throw new Error("STUDIO_ARTIFACT_NOT_PROVEN");
  }

  const readback = await read(runPath);
  if (
    !canonicalRun(readback) ||
    readback.id !== run.id ||
    readback.run_attempt !== run.run_attempt
  ) {
    throw new Error("STUDIO_ATTEMPT_CHANGED");
  }
  await exactMain();
  return {
    sourceSha: sha,
    runId: run.id,
    runAttempt: run.run_attempt,
    jobId: job.id,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const token = process.env.GH_TOKEN;
    if (!token) throw new Error("RELEASE_READ_NOT_CONFIGURED");
    const result = await verifyStudioReleaseSource({
      repo: process.env.GITHUB_REPOSITORY,
      sha: process.argv[2],
      read: async (path) => {
        const response = await fetch("https://api.github.com" + path, {
          headers: {
            Authorization: "Bearer " + token,
            Accept: "application/vnd.github+json",
          },
          signal: AbortSignal.timeout(10000),
          redirect: "error",
        });
        if (!response.ok) throw new Error("GITHUB_READ_FAILED");
        return response.json();
      },
    });
    console.log(JSON.stringify(result));
  } catch (error) {
    const code =
      error instanceof Error && /^[A-Z_]+$/.test(error.message) ? error.message : "READ_FAILED";
    console.error("Studio exact-head release check held: " + code);
    process.exitCode = 1;
  }
}
