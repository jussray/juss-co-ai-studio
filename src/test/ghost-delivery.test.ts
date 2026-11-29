import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGhostDraft } from "@/lib/ghost.server";

beforeEach(() => {
  vi.stubEnv("LOVABLE_API_KEY", "synthetic-lovable");
  vi.stubEnv("GHOST_API_KEY", "synthetic-ghost");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Ghost draft delivery", () => {
  it("does not contact the provider without configuration", async () => {
    vi.stubEnv("GHOST_API_KEY", "");
    const request = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", request);
    expect(await createGhostDraft("title", "body")).toEqual({
      ok: false,
      reason: "ghost_not_connected",
    });
    expect(request).not.toHaveBeenCalled();
  });

  it("sends only a draft to the fixed endpoint with redirects disabled", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", request);
    expect(await createGhostDraft("title", "body")).toEqual({ ok: true });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      "https://connector-gateway.lovable.dev/ghost/posts/?source=html",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        body: JSON.stringify({
          posts: [{ title: "title", html: "body", status: "draft", tags: ["Build notes"] }],
        }),
      }),
    );
  });

  it.each([new Error("synthetic transport error"), new DOMException("timeout", "TimeoutError")])(
    "records uncertain delivery without retry: %s",
    async (error) => {
      const request = vi.fn<typeof fetch>().mockRejectedValue(error);
      vi.stubGlobal("fetch", request);
      expect(await createGhostDraft("title", "body")).toEqual({
        ok: false,
        reason: "ghost_delivery_unknown",
      });
      expect(request).toHaveBeenCalledTimes(1);
    },
  );

  it("does not log or read provider response text", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = new Response("synthetic private response", { status: 502 });
    const read = vi.spyOn(response, "text");
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(response));
    expect(await createGhostDraft("title", "body")).toEqual({
      ok: false,
      reason: "ghost_error_502",
    });
    expect(read).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("cancels an oversized or unfinished error response without buffering it", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.of(1));
      },
      cancel() {
        cancelled = true;
      },
    });
    const response = new Response(body, { status: 503 });
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(response));
    expect(await createGhostDraft("title", "body")).toEqual({
      ok: false,
      reason: "ghost_error_503",
    });
    expect(cancelled).toBe(true);
  });
});
