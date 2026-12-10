import { describe, expect, it, vi } from "vitest";
import { runEditorialBatch } from "@/lib/editorial-batch";

const now = Date.parse("2026-12-09T12:00:00Z");
const sha = "a".repeat(40);
const inventory = [
  { id: 1, name: "promptos", owner: { login: "Jussray" }, private: false, archived: false },
  { id: 2, name: "chief-ai-machine", owner: { login: "jussray" }, private: false, archived: false },
  { id: 3, name: "unapproved-new", owner: { login: "jussray" }, private: false, archived: false },
  { id: 4, name: "hidden", owner: { login: "jussray" }, private: true, archived: false },
];
const commit = {
  sha,
  commit: { committer: { date: "2026-12-09T10:00:00Z" }, message: "NEVER COPY raw commit text" },
};

describe("founder editorial batch", () => {
  it("creates guarded, GitHub-linked activity notes only for approved public repos and reports new candidates", async () => {
    const request = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/users/jussray/repos?")) return Response.json(inventory);
      if (url.includes("/repos/jussray/promptos/commits?")) return Response.json([commit, commit]);
      if (url.includes("/repos/jussray/chief-ai-machine/commits?")) return Response.json([]);
      throw new Error("unexpected request");
    });
    const result = await runEditorialBatch(request, now, ["promptos", "chief-ai-machine"]);
    expect(result.status).toBe("complete_sample");
    expect(result.author.githubUrl).toBe("https://github.com/Jussray");
    expect(result.author.automation).toBe("automated_draft");
    expect(result.authorizesPublication).toBe(false);
    expect(result.candidates.map((r) => r.name)).toEqual(["unapproved-new"]);
    expect(result.rows.find((r) => r.repo === "chief-ai-machine")?.status).toBe(
      "no_change_in_sample",
    );
    const row = result.rows.find((r) => r.repo === "promptos");
    expect(row?.status).toBe("activity_sample");
    if (row?.status !== "activity_sample") throw new Error("draft missing");
    expect(row.sources).toEqual([`https://github.com/Jussray/promptos/commit/${sha}`]);
    expect(row.sourceKeys).toEqual([`promptos:${sha}`]);
    expect(JSON.stringify(result)).not.toContain("NEVER COPY");
    expect(JSON.stringify(result)).not.toContain("hidden");
    for (const [, options] of request.mock.calls) {
      expect(new Headers(options?.headers).has("authorization")).toBe(false);
      expect(options?.credentials).toBe("omit");
      expect(options?.redirect).toBe("error");
    }
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("labels a rolling window as commit activity, not evidence of shipped changes", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockImplementation(async (input) =>
        String(input).includes("/users/jussray/repos?")
          ? Response.json(inventory)
          : Response.json([{ ...commit, commit: { committer: { date: "2026-12-08T16:00:00Z" } } }]),
      );
    const result = await runEditorialBatch(request, now, ["promptos"]);
    const row = result.rows[0];
    expect(row?.status).toBe("activity_sample");
    if (row?.status !== "activity_sample") throw new Error("activity note missing");
    expect(row.draft.title).toContain("Public activity note");
    expect(row.draft.text).toContain("24 hours ending 2026-12-09T12:00:00.000Z");
    expect(row.draft.text).toContain("1 public commit");
    expect(row.draft.text).toContain("does not tell us what changed for you");
    expect(row.draft.text).not.toMatch(/landed|shipped/i);
    expect(result.persisted).toBe(false);
    expect(result.authorizesPublication).toBe(false);
  });

  it("marks failed repository reads unknown instead of reporting no change", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockImplementation(async (input) =>
        String(input).includes("/users/jussray/repos?")
          ? Response.json(inventory)
          : new Response("unavailable", { status: 503 }),
      );
    const result = await runEditorialBatch(request, now, ["promptos", "absent"]);
    expect(result.status).toBe("partial");
    expect(result.notObserved).toEqual(["absent"]);
    expect(result.rows).toEqual([{ repo: "promptos", status: "unknown" }]);
  });

  it("does not draft from invalid, future or stale commit evidence", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockImplementation(async (input) =>
        String(input).includes("/users/jussray/repos?")
          ? Response.json(inventory)
          : Response.json([{ ...commit, commit: { committer: { date: "2026-12-10T10:00:00Z" } } }]),
      );
    const result = await runEditorialBatch(request, now, ["promptos"]);
    expect(result.rows).toEqual([{ repo: "promptos", status: "unknown" }]);
  });
});
