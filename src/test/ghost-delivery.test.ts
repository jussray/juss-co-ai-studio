import { afterEach, describe, expect, it, vi } from "vitest";
import { createGhostDraft } from "@/lib/ghost.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("retired Ghost delivery", () => {
  it("never contacts the retired provider even with historical configuration", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "synthetic-lovable");
    vi.stubEnv("GHOST_API_KEY", "synthetic-ghost");
    const request = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", request);
    expect(await createGhostDraft()).toEqual({ ok: false, reason: "ghost_retired" });
    expect(request).not.toHaveBeenCalled();
  });
});
