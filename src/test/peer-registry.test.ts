import { describe, expect, it, vi } from "vitest";
import { parseRegistry, peers, readRegistry, registryUrl } from "@/lib/peer-registry";

function fixture() {
  const routes = ["founder-control-room", "", "solcontinuity", "promptos"];
  return {
    metadata: { count: 4 },
    servers: peers.map((p, i) => ({
      server: {
        name: p.id,
        version: "1.0.0",
        remotes: [
          {
            type: "streamable-http",
            url:
              i === 1
                ? "https://chief-ai.mcgill-raylene.workers.dev/mcp"
                : "https://api.foundercontrolroom.org/mcp/portfolio/" + routes[i],
            ...(p.auth
              ? { headers: [{ name: "Authorization", isRequired: true, isSecret: true }] }
              : {}),
          },
        ],
      },
    })),
  };
}

describe("Public peer registry boundary", () => {
  it("returns only the four canonical identities and authentication requirements", () => {
    expect(parseRegistry(fixture())).toEqual(peers.map(({ name, auth }) => ({ name, auth })));
  });
  it("rejects unknown endpoints and duplicate identities", () => {
    const input = fixture();
    input.servers[0]!.server.remotes[0]!.url = "https://example.com";
    expect(parseRegistry(input)).toBeNull();
    const duplicate = fixture();
    duplicate.servers[1] = duplicate.servers[0]!;
    expect(parseRegistry(duplicate)).toBeNull();
  });
  it("rejects credential values rather than forwarding them", () => {
    const input = fixture();
    const header = input.servers[0]!.server.remotes[0]!.headers![0]!;
    Object.assign(header, { value: "synthetic-secret" });
    expect(parseRegistry(input)).toBeNull();
  });
  it("does not claim runtime status or invoke transports", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(fixture())));
    const result = await readRegistry(request);
    expect(result.state).toBe("metadata-observed");
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[0]).toBe(registryUrl);
    expect(new Headers(request.mock.calls[0]?.[1]?.headers).has("Authorization")).toBe(false);
    expect(request.mock.calls[0]?.[1]?.credentials).toBe("omit");
  });
  it("fails closed on unavailable metadata", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("unavailable", { status: 503 }));
    expect(await readRegistry(request)).toEqual({
      state: "unavailable",
      observedAt: null,
      peers: [],
    });
  });
  it("cancels oversized streams without consuming the entire response", async () => {
    let cancelled = false;
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls++;
        controller.enqueue(new Uint8Array(16384).fill(32));
        if (pulls === 8) controller.close();
      },
      cancel() {
        cancelled = true;
      },
    });
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(body));
    expect((await readRegistry(request)).state).toBe("unavailable");
    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThan(8);
  });
  it("rejects invalid UTF-8 even inside ignored upstream fields", async () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ ...fixture(), ignored: "x" }));
    bytes[bytes.length - 3] = 255;
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(bytes));
    expect((await readRegistry(request)).state).toBe("unavailable");
  });
});
