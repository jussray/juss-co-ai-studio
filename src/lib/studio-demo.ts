export const demoModes = ["promptos", "chief", "sol"] as const;
export type DemoMode = (typeof demoModes)[number];
export const scenarios = ["healthy", "primary-down", "all-down"] as const;
export type Scenario = (typeof scenarios)[number];
export function runStudioDemo(mode: string, raw: string) {
  const input = raw.trim();
  if (!input || raw.length > 600) throw new Error("Use 1–600 characters.");
  let output: string;
  switch (mode) {
    case "promptos":
      output = `Goal: ${input}\nContext: supply relevant facts and audience.\nConstraints: identify privacy, scope, and allowed actions.\nOutput: define the deliverable and format.\nVerification: list acceptance criteria and unknowns.`;
      break;
    case "chief":
      output = `Request: ${input}\nObserve: gather current evidence.\nOrient: distinguish facts and assumptions.\nDecide: compare alternatives and risks.\nPropose: select a reversible next step for review.\nNo execution or authority granted.`;
      break;
    case "sol":
      if (!scenarios.some((s) => s === input)) throw new Error("Choose a synthetic scenario.");
      output =
        input === "healthy"
          ? "Route A eligible; Route B available as fallback."
          : input === "primary-down"
            ? "Route A unavailable; Route B eligible in this synthetic example."
            : "No eligible route. Stop and request recovery evidence.";
      break;
    default:
      throw new Error("Unknown demonstration.");
  }
  return { kind: "local-demo" as const, output };
}
export const goals = ["new-build", "integration", "repair"] as const;
export const evidenceLevels = ["unknown", "source", "runtime"] as const;
export const stages = ["planning", "prototype", "production"] as const;
export function buildDiagnostic(goal: string, evidence: string, stage: string) {
  if (
    !goals.some((v) => v === goal) ||
    !evidenceLevels.some((v) => v === evidence) ||
    !stages.some((v) => v === stage)
  )
    throw new Error("Choose valid diagnostic options.");
  const nextStep =
    evidence === "unknown"
      ? "Document scope and gather current evidence."
      : evidence === "source"
        ? "Verify the exact source behavior in a controlled runtime."
        : "Review runtime evidence, authority, security, and acceptance criteria.";
  return {
    status: "draft" as const,
    nextStep,
    summary: `Goal: ${goal}\nStage: ${stage}\nEvidence: ${evidence} (self-reported)\nNext step: ${nextStep}\nNo request has been submitted.`,
  };
}
