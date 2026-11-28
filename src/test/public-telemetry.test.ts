import { describe, expect, it, vi } from "vitest";
import { readPublicUpdates } from "@/lib/public-telemetry";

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
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ private: false }))
      .mockResolvedValueOnce(response([{ sha, commit: { message: "Public change\nDetails", author: { date: "2026-11-26T12:00:00Z" } } }]));
    const result = await readPublicUpdates("promptos", request);
    expect(result.error).toBeNull();
    expect(result.observedAt).not.toBeNull();
    expect(result.updates).toEqual([{ sha, url: `https://github.com/Jussray/promptos/commit/${sha}`, message: "Public change", date: "2026-11-26T12:00:00Z" }]);
    expect(request.mock.calls.every(([, options]) => !new Headers(options?.headers).has("Authorization"))).toBe(true);
  });
  it("fails closed when GitHub returns an error after visibility was confirmed", async () => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ private: false }))
      .mockResolvedValueOnce(response({ message: "internal detail" }, 403));
    const result = await readPublicUpdates("promptos", request);
    expect(result.updates).toEqual([]);
    expect(result.observedAt).toBeNull();
    expect(result.error).not.toContain("internal detail");
  });
});
