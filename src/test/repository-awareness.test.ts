import { describe, expect, it, vi } from "vitest";
import { readRepositoryAwareness, reconcileRepositoryAwareness } from "@/lib/repository-awareness";

const row = (id: number, name: string, extra = {}) => ({
  id,
  name,
  owner: { login: "jussray" },
  private: false,
  archived: false,
  ...extra,
});

describe("repository awareness", () => {
  it("detects new public repositories without granting delivery authority", () => {
    const report = reconcileRepositoryAwareness(
      [row(1, "promptos"), row(2, "new-repo")],
      ["promptos", "missing"],
      61,
    );
    expect(report.candidates.map((r) => r.name)).toEqual(["new-repo"]);
    expect(report.notObserved).toEqual(["missing"]);
    expect(report.unobservedAgainstReportedTotal).toBe(59);
    expect(report.authorizesPublication).toBe(false);
  });

  it("never returns restricted, private, archived or other-owner names", () => {
    const report = reconcileRepositoryAwareness(
      [
        row(1, "jbh-private"),
        row(2, "hidden", { private: true }),
        row(3, "retired", { archived: true }),
        row(4, "other", { owner: { login: "someone-else" } }),
      ],
      [],
    );
    expect(report.candidates).toEqual([]);
    expect(report.eligible).toHaveLength(0);
    expect(report.publicObserved).toBe(2);
    expect(report.excludedPublicCount).toBe(2);
  });

  it("does not count duplicate repository IDs as coverage", () => {
    const report = reconcileRepositoryAwareness([row(1, "promptos"), row(1, "promptos")], []);
    expect(report.publicObserved).toBe(1);
  });

  it("fails closed on conflicting duplicate repository records", () => {
    expect(() =>
      reconcileRepositoryAwareness([row(1, "promptos"), row(1, "renamed")], []),
    ).toThrow();
  });

  it("reads every page and never sends authorization or follows redirects", async () => {
    const first = Array.from({ length: 100 }, (_, i) => row(i + 1, `repo-${i}`));
    const request = vi.fn<typeof fetch>();
    request.mockResolvedValueOnce(Response.json(first));
    request.mockResolvedValueOnce(Response.json([row(101, "new-repo")]));
    const report = await readRepositoryAwareness([], request);
    expect(report.eligible).toHaveLength(101);
    expect(request).toHaveBeenCalledTimes(2);
    for (const [url, options] of request.mock.calls) {
      expect(String(url)).toContain("https://api.github.com/users/jussray/repos?");
      expect(new Headers(options?.headers).has("authorization")).toBe(false);
      expect(options?.redirect).toBe("error");
      expect(options?.credentials).toBe("omit");
    }
  });

  it("rejects incomplete or malformed provider data rather than reporting full coverage", async () => {
    const request = vi.fn<typeof fetch>();
    request.mockResolvedValueOnce(Response.json({ unexpected: true }));
    await expect(readRepositoryAwareness([], request)).rejects.toThrow();
  });
});
