import { describe, expect, it } from "vitest";
import { buildDiagnostic, runStudioDemo } from "@/lib/studio-demo";

describe("Browser-local Studio examples", () => {
  it("preserves task input as data", () => {
    const result = runStudioDemo("promptos", "Write a lesson");
    expect(result.output).toContain("Write a lesson");
    expect(result.kind).toBe("local-demo");
  });
  it("keeps Chief proposals separate from execution", () => {
    expect(runStudioDemo("chief", "Plan a launch").output).toContain("No execution");
  });
  it("demonstrates synthetic failover without provider access", () => {
    expect(runStudioDemo("sol", "primary-down").output).toContain("Route B");
    expect(runStudioDemo("sol", "all-down").output).toContain("No eligible route");
  });
  it("rejects invalid modes and inputs", () => {
    expect(() => runStudioDemo("unknown", "x")).toThrow();
    expect(() => runStudioDemo("promptos", "x".repeat(601))).toThrow();
    expect(() => runStudioDemo("sol", "external-url")).toThrow();
  });
  it("returns a draft, never a submitted inquiry or verified delivery", () => {
    const result = buildDiagnostic("new-build", "unknown", "planning");
    expect(result.status).toBe("draft");
    expect(result.nextStep).toContain("scope");
    expect(result.summary).toContain("No request has been submitted.");
  });
});
