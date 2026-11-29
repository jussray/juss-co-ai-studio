import { describe, expect, it, vi } from "vitest";
import { readPublicReleases } from "@/lib/public-releases";

const release = {
  id: 42,
  tag_name: "v1.0",
  name: "Release 1",
  draft: false,
  prerelease: false,
  published_at: "2026-11-27T12:00:00Z",
  body: "Public notes",
  html_url: "https://untrusted.example",
};
function fake(...values: unknown[]) {
  return vi.fn<typeof fetch>().mockImplementation(async () => {
    const value = values.shift();
    if (value === undefined) throw new Error("Unexpected request");
    return value instanceof Response ? value : new Response(JSON.stringify(value));
  });
}
describe("Public release notes", () => {
  it("stops at private visibility and rejects invalid repository paths", async () => {
    const request = fake({ private: true });
    expect((await readPublicReleases("promptos", request)).observedAt).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
    expect((await readPublicReleases("../bad", request)).observedAt).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("filters drafts, labels prereleases, bounds notes and uses canonical links", async () => {
    const request = fake({ private: false }, [
      release,
      { ...release, id: 43, tag_name: "beta/2", prerelease: true, body: "x".repeat(1000) },
      { ...release, id: 44, draft: true },
    ]);
    const result = await readPublicReleases("promptos", request);
    expect(result.error).toBeNull();
    expect(result.releases).toHaveLength(2);
    expect(result.releases[0]?.url).toBe("https://github.com/Jussray/promptos/releases/tag/v1.0");
    expect(result.releases[1]?.prerelease).toBe(true);
    expect(result.releases[1]?.notes).toHaveLength(400);
    expect(result.releases[1]?.url).toBe(
      "https://github.com/Jussray/promptos/releases/tag/beta%2F2",
    );
    for (const [, options] of request.mock.calls) {
      expect(options).toMatchObject({ credentials: "omit", redirect: "error" });
      expect(new Headers(options?.headers).has("Authorization")).toBe(false);
    }
  });
  it("distinguishes observed empty results from unavailable data", async () => {
    const result = await readPublicReleases("promptos", fake({ private: false }, []));
    expect(result.error).toBeNull();
    expect(result.releases).toEqual([]);
    expect(result.observedAt).not.toBeNull();
  });
  it("rejects malformed responses and HTTP errors", async () => {
    for (const value of [
      [{ ...release, published_at: "bad" }],
      [{ ...release, tag_name: ".." }],
      [release, release],
      new Response("bad", { status: 403 }),
    ]) {
      expect(
        (await readPublicReleases("promptos", fake({ private: false }, value))).observedAt,
      ).toBeNull();
    }
  });
  it("cancels oversized response streams", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array(131073).fill(32));
      },
      cancel() {
        cancelled = true;
      },
    });
    expect(
      (await readPublicReleases("promptos", fake({ private: false }, new Response(body))))
        .observedAt,
    ).toBeNull();
    expect(cancelled).toBe(true);
  });
});
