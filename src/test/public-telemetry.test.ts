import { describe, expect, it, vi } from "vitest";
import { readPublicUpdates, readPublicMilestones, milestoneProgress } from "@/lib/public-telemetry";

const sha = "a".repeat(40);
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

describe("Public source telemetry", () => {
  it("never requests commits when visibility is private", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response({ private: true }));
    const result = await readPublicUpdates("promptos", request);
    expect(result.updates).toEqual([]);
    expect(result.observedAt).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("never requests an unknown repository", async () => {
    const request = vi.fn<typeof fetch>();
    const result = await readPublicUpdates("unlisted", request);
    expect(result.updates).toEqual([]);
    expect(request).not.toHaveBeenCalled();
  });
  it("returns public source receipts without credentials or arbitrary URLs", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ private: false }))
      .mockResolvedValueOnce(
        response([
          {
            sha,
            commit: { message: "Public change\nDetails", author: { date: "2026-11-26T12:00:00Z" } },
          },
        ]),
      );
    const result = await readPublicUpdates("promptos", request);
    expect(result.error).toBeNull();
    expect(result.observedAt).not.toBeNull();
    expect(result.updates).toEqual([
      {
        sha,
        url: `https://github.com/Jussray/promptos/commit/${sha}`,
        message: "Public change",
        date: "2026-11-26T12:00:00Z",
      },
    ]);
    expect(
      request.mock.calls.every(
        ([, options]) => !new Headers(options?.headers).has("Authorization"),
      ),
    ).toBe(true);
  });
  it("fails closed when GitHub returns an error after visibility was confirmed", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ private: false }))
      .mockResolvedValueOnce(response({ message: "internal detail" }, 403));
    const result = await readPublicUpdates("promptos", request);
    expect(result.updates).toEqual([]);
    expect(result.observedAt).toBeNull();
    expect(result.error).not.toContain("internal detail");
  });
});

describe("Public milestone receipts", () => {
  it("reports no percentage for an empty milestone", () => {
    expect(milestoneProgress(0, 0)).toBeNull();
  });
  it("calculates only the scoped issue closure ratio", () => {
    expect(milestoneProgress(3, 1)).toBe(25);
  });
  it("does not fetch milestones from a private repository", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response({ private: true }));
    expect((await readPublicMilestones("promptos", request)).milestones).toEqual([]);
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("returns a public milestone link and source-derived count", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ private: false }))
      .mockResolvedValueOnce(
        response([
          { number: 1, title: "Public milestone", state: "open", open_issues: 3, closed_issues: 1 },
        ]),
      );
    const result = await readPublicMilestones("promptos", request);
    expect(result.error).toBeNull();
    expect(result.milestones).toEqual([
      {
        number: 1,
        title: "Public milestone",
        state: "open",
        open: 3,
        closed: 1,
        progress: 25,
        url: "https://github.com/Jussray/promptos/milestone/1",
      },
    ]);
  });
});

describe("Bounded public telemetry", () => {
  it("rejects commit counts exceeding the requested limit", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ private: false }))
      .mockResolvedValueOnce(
        response(
          Array.from({ length: 6 }, () => ({ sha, commit: { message: "Change", author: null } })),
        ),
      );
    expect((await readPublicUpdates("promptos", request)).observedAt).toBeNull();
  });
  it("rejects oversized milestone responses", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ private: false }))
      .mockResolvedValueOnce(response("x".repeat(524289)));
    expect((await readPublicMilestones("promptos", request)).observedAt).toBeNull();
  });
});
