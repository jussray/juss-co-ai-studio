import { describe, expect, it, vi } from "vitest";
import { billingProducts, catalogUrl, parseCatalog, readCatalog } from "@/lib/jusspay-catalog";

const fixture = () =>
  billingProducts.map((p) => ({
    ...p,
    offerConfigured: false,
    purchaseStatus: "unavailable",
    providerAvailabilityVerified: false,
    termsUrl: "https://untrusted.example",
    unitAmount: 1234,
  }));

describe("JussPay catalog reader", () => {
  it("projects known identifiers and excludes arbitrary fields", () => {
    const offers = parseCatalog(fixture());
    expect(offers).toHaveLength(5);
    expect(offers?.[0]).not.toHaveProperty("termsUrl");
    expect(offers?.[0]).not.toHaveProperty("unitAmount");
  });
  it("rejects duplicate and unknown products", () => {
    const items = fixture();
    items[1] = items[0]!;
    expect(parseCatalog(items)).toBeNull();
    expect(
      parseCatalog(fixture().map((p, i) => (i === 0 ? { ...p, id: "unknown" } : p))),
    ).toBeNull();
  });
  it("rejects false readiness and inconsistent configuration", () => {
    expect(
      parseCatalog(
        fixture().map((p, i) => (i === 0 ? { ...p, providerAvailabilityVerified: true } : p)),
      ),
    ).toBeNull();
    const items = fixture();
    items[0]!.purchaseStatus = "requires_provider_validation";
    expect(parseCatalog(items)).toBeNull();
    items[0]!.offerConfigured = true;
    expect(parseCatalog(items)?.[0]?.providerAvailabilityVerified).toBe(false);
  });
  it("uses a fixed credential-free GET without redirects", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(fixture())));
    expect((await readCatalog(request)).state).toBe("catalog-observed");
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[0]).toBe(catalogUrl);
    expect(request.mock.calls[0]?.[1]).toMatchObject({
      method: "GET",
      credentials: "omit",
      redirect: "error",
    });
    expect(new Headers(request.mock.calls[0]?.[1]?.headers).has("Authorization")).toBe(false);
  });
  it("fails closed on HTTP errors, malformed JSON and oversized bodies", async () => {
    for (const response of [
      new Response("bad", { status: 503 }),
      new Response("bad"),
      new Response("x".repeat(32769)),
    ]) {
      expect((await readCatalog(vi.fn<typeof fetch>().mockResolvedValue(response))).state).toBe(
        "unavailable",
      );
    }
  });
  it("cancels the upstream stream when UTF-8 decoding fails", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(Uint8Array.of(255));
      },
      cancel() {
        cancelled = true;
      },
    });
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(body));
    expect((await readCatalog(request)).state).toBe("unavailable");
    expect(cancelled).toBe(true);
  });
});
