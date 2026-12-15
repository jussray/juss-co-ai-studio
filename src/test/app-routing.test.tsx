import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { getRouter } from "@/router";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("preserves the server observation in the browser query cache", async () => {
    const server = getRouter();
    const browser = getRouter();
    const observation = { observedAt: "2026-12-15T02:40:00Z", repos: [] };
    server.options.context.queryClient.setQueryData(["public-projects"], observation);
    const state = await server.options.dehydrate?.();
    expect(state).toBeDefined();
    if (!state) throw new Error("Missing query hydration state");
    await browser.options.hydrate?.(state);
    expect(browser.options.context.queryClient.getQueryData(["public-projects"])).toEqual(
      observation,
    );
  });

  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
