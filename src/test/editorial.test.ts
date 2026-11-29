import { describe, expect, it } from "vitest";
import { prepareEditorial } from "@/lib/editorial";

const now = Date.parse("2026-11-28T04:00:00Z");
const sha = "a".repeat(40);
const source = {
  name: "PromptOS",
  repo: "promptos",
  observedAt: "2026-11-28T03:00:00Z",
  updates: [
    {
      sha,
      date: "2026-11-27T12:00:00Z",
      message: "PRIVATE-LIKE CONTENT",
      url: "https://evil.example",
    },
  ],
};

describe("Editorial source boundary", () => {
  it("includes canonical evidence without forwarding raw messages or URLs", () => {
    const result = prepareEditorial(source, now);
    expect(result.status).toBe("draft");
    if (result.status !== "draft") throw new Error("Expected draft");
    expect(result.newsletter).toContain(`https://github.com/Jussray/promptos/commit/${sha}`);
    expect(JSON.stringify(result)).not.toMatch(/PRIVATE-LIKE|evil\.example/);
    expect(result.social).toContain("not proof of launch");
  });
  it("rejects stale, future, and malformed observation timestamps", () => {
    for (const observedAt of ["2026-11-25T00:00:00Z", "2026-11-29T00:00:00Z", "bad"])
      expect(prepareEditorial({ ...source, observedAt }, now).status).toBe("unavailable");
  });
  it("rejects missing usable evidence", () => {
    expect(prepareEditorial({ ...source, updates: [{ sha: "bad", date: null }] }, now).status).toBe(
      "unavailable",
    );
  });
  it("counts duplicate commits only once", () => {
    const result = prepareEditorial(
      { ...source, updates: [...source.updates, ...source.updates] },
      now,
    );
    expect(result.status).toBe("draft");
    if (result.status === "draft") expect(result.newsletter).toContain("1 public commit");
  });
  it("rejects invalid repository paths", () => {
    expect(prepareEditorial({ ...source, repo: "../private" }, now).status).toBe("unavailable");
  });
});
