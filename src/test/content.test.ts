import { describe, it, expect } from "vitest";
import { projects, findProject } from "@/lib/content";
describe("Public project boundary", () => {
  it("allows only the four requested projects", () => {
    expect(projects.map((p) => p.repo)).toEqual([
      "founder-control-room",
      "chief-ai-machine",
      "promptos",
      "solcontinuity",
    ]);
    expect(findProject("private-control")).toBeUndefined();
  });
  it("does not claim original project launch status from repository activity", () => {
    expect(projects.map((p) => p.status)).toEqual([
      "Building",
      "In progress",
      "Building",
      "Building",
    ]);
  });
});
