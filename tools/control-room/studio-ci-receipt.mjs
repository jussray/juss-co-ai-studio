import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY = "jussray/juss-co-ai-studio";
export const LANES = Object.freeze([
  "checkout",
  "source",
  "bun",
  "deps",
  "node",
  "receipt_contract",
  "audience",
  "unit",
  "types",
  "build",
  "lint",
]);
const OUTCOMES = new Set(["success", "failure", "cancelled", "skipped"]);
const sha = (value) => (typeof value === "string" && /^[a-f0-9]{40}$/.test(value) && !/^0+$/.test(value) ? value : null);
const id = (value) =>
  typeof value === "string" && /^[1-9][0-9]{0,19}$/.test(value) ? value : null;

export function buildStudioReceipt(env = process.env) {
  const repository = env.GITHUB_REPOSITORY === REPOSITORY ? REPOSITORY : null;
  const expectedSha = sha(env.EXPECTED_SHA);
  const observedSha = sha(env.OBSERVED_SHA);
  const runId = id(env.GITHUB_RUN_ID);
  const runAttempt = id(env.GITHUB_RUN_ATTEMPT);
  const lanes = Object.fromEntries(
    LANES.map((lane) => {
      const value = env[`CI_${lane.toUpperCase()}`];
      return [lane, OUTCOMES.has(value) ? value : "unknown"];
    }),
  );
  const exactHead = Boolean(
    expectedSha && expectedSha === observedSha && lanes.source === "success",
  );
  const passed = Boolean(
    repository &&
    exactHead &&
    runId &&
    runAttempt &&
    Object.values(lanes).every((value) => value === "success"),
  );
  return {
    schemaVersion: 1,
    repository,
    expectedSha,
    observedSha,
    exactHead,
    runId,
    runAttempt,
    scope: "studio-repository-ci",
    state: passed ? "passed" : "blocked",
    lanes,
    runtimeVerified: false,
    deploymentVerified: false,
    mergeAuthorized: false,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const receipt = buildStudioReceipt();
    mkdirSync("artifacts", { recursive: true });
    writeFileSync("artifacts/studio-ci-receipt.json", JSON.stringify(receipt, null, 2) + "\n");
    if (receipt.state === "passed") console.log("STUDIO_CI_RECEIPT_PASSED");
    else {
      console.error("STUDIO_CI_RECEIPT_BLOCKED");
      process.exitCode = 1;
    }
  } catch {
    console.error("STUDIO_CI_RECEIPT_WRITE_FAILED");
    process.exitCode = 1;
  }
}
