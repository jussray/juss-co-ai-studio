import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBeehiivDraft, readBeehiivDraft } from "@/lib/beehiiv.server";

const publication = "pub_11111111-1111-1111-1111-111111111111";
const postId = "post_22222222-2222-2222-2222-222222222222";
const draft = { title: "Field Notes", html: "<p>Evidence for you.</p>" };

beforeEach(() => {
  vi.stubEnv("BEEHIIV_PUBLICATION_ID", publication);
  vi.stubEnv("BEEHIIV_API_KEY", "synthetic-key");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("beehiiv draft-only transport", () => {
  it("never submits to an unbound publication", async () => {
    const request = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", request);
    expect((await createBeehiivDraft(draft, "other")).state).toBe("blocked");
    expect(request).not.toHaveBeenCalled();
  });

  it("uses draft status and treats creation as acceptance only", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ data: { id: postId } }, { status: 201 }));
    vi.stubGlobal("fetch", request);
    expect(await createBeehiivDraft(draft, publication)).toEqual({
      state: "accepted",
      postId,
    });
    expect(request).toHaveBeenCalledExactlyOnceWith(
      `https://api.beehiiv.com/v2/publications/${publication}/posts`,
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        body: JSON.stringify({
          title: draft.title,
          body_content: draft.html,
          status: "draft",
        }),
      }),
    );
  });

  it("holds an ambiguous response without retry", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", request);
    expect((await createBeehiivDraft(draft, publication)).state).toBe("unknown");
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("requires a distinct readback of the same draft identity", async () => {
    const request = vi.fn<typeof fetch>();
    request.mockResolvedValueOnce(new Response(null, { status: 202 }));
    request.mockResolvedValueOnce(Response.json({ data: { id: postId, status: "draft" } }));
    request.mockResolvedValueOnce(Response.json({ data: { id: postId, status: "confirmed" } }));
    vi.stubGlobal("fetch", request);
    expect((await readBeehiivDraft(publication, postId)).state).toBe("accepted");
    expect((await readBeehiivDraft(publication, postId)).state).toBe("draft_observed");
    expect((await readBeehiivDraft(publication, postId)).state).toBe("unknown");
    expect(request.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });
});
