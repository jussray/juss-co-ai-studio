import { describe, expect, it } from "vitest";
import { createMemoryHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { Route as IndexRoute } from "./index";
import { Route as LegacyIndexRoute } from "./index_";

describe("Field Notes preview routing", () => {
  for (const path of ["/", "/index"]) {
    it("redirects " + path + " to /dash", async () => {
      const root = createRootRoute();
      const index = createRoute({ getParentRoute: () => root, path: "/", beforeLoad: IndexRoute.options.beforeLoad as never });
      const legacy = createRoute({ getParentRoute: () => root, path: "/index", beforeLoad: LegacyIndexRoute.options.beforeLoad as never });
      const dash = createRoute({ getParentRoute: () => root, path: "/dash" });
      const router = createRouter({ routeTree: root.addChildren([index, legacy, dash]), history: createMemoryHistory({ initialEntries: [path] }) });
      await router.load();
      expect(router.state.location.pathname).toBe("/dash");
    });
  }
});
