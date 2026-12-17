import { describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { QueryClient } from "@tanstack/react-query";

const { fetchPage } = vi.hoisted(() => ({
  fetchPage: vi.fn(() => new Response("app router")),
}));

vi.mock("@tanstack/react-start/server-entry", () => ({ default: { fetch: fetchPage } }));

import { routeTree } from "@/routeTree.gen";
import server from "@/server";

describe("Field Notes preview routing", () => {
  it("registers /dash in the actual generated route tree", () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory(),
    });
    expect(router.matchRoutes("/dash").at(-1)?.routeId).toBe("/dash");
  });

  it.each(["GET", "HEAD"])("redirects legacy %s /index to /dash", async (method) => {
    const response = await server.fetch(
      new Request("https://notes.example/index?preview=1", { method }),
      undefined,
      undefined,
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("/dash?preview=1");
  });

  it.each([
    ["GET", "/"],
    ["GET", "/dash"],
    ["GET", "/lab"],
    ["GET", "/index/unknown"],
    ["POST", "/index"],
  ])("leaves %s %s to the router", async (method, path) => {
    const request = new Request("https://notes.example" + path, { method });
    await server.fetch(request, undefined, undefined);
    expect(fetchPage).toHaveBeenLastCalledWith(request, undefined, undefined);
  });
});
