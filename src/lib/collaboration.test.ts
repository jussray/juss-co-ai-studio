import { describe, it, expect } from "vitest";
import { prepareCollaboration, collaborationOptions } from "./collaboration";
describe("collaboration preparation", () => {
  it("makes distinct, explicitly unsubmitted briefs for every category", () => {
    const briefs = collaborationOptions.map(({ id }) => prepareCollaboration(id));
    expect(new Set(briefs.map((brief) => brief.summary)).size).toBe(collaborationOptions.length);
    for (const brief of briefs) {
      expect(brief.status).toBe("draft");
      expect(brief.submitted).toBe(false);
      expect(brief.summary).toMatch(/Not submitted/);
    }
  });
  it("rejects unknown and injected options", () => {
    for (const value of ["unknown", "constructor", "__proto__", "<script>", {}, null]) {
      expect(() => prepareCollaboration(value)).toThrow();
    }
  });
  it("does not collect personal data or grant authority", () => {
    const brief = prepareCollaboration("research");
    expect(Object.keys(brief).sort()).toEqual(["status", "submitted", "summary"]);
    expect(brief.summary).toMatch(/public project/);
  });
});
