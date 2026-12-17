import { describe, expect, it, vi } from "vitest";

const { fetchPage } = vi.hoisted(() => ({
  fetchPage: vi.fn(() => new Response("app router")),
}));

vi.mock("@tanstack/react-start/server-entry", () => ({ default: { fetch: fetchPage } }));

import server from "@/server";

describe("Field Notes preview entry", () => {
  it.each(["GET", "HEAD"])("redirects %s /index to the canonical home", async (method) => {
    const response = await server.fetch(
      new Request("https://notes.example/index?preview=1", { method }),
      undefined,
      undefined,
    );

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("/?preview=1");
    expect(await response.text()).toBe("");
  });

  it.each([
    ["GET", "/"],
    ["GET", "/lab"],
    ["GET", "/dash"],
    ["GET", "/index/unknown"],
    ["POST", "/index"],
  ])("leaves %s %s to the existing router", async (method, path) => {
    const request = new Request("https://notes.example" + path, { method });

    const response = await server.fetch(request, undefined, undefined);

    expect(fetchPage).toHaveBeenLastCalledWith(request, undefined, undefined);
    expect(response.headers.get("location")).toBeNull();
  });
});
