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
  it("accepts newer approved JussPay product keys without advertising them as Studio offers", async () => {
    const extra = [
      "protect_one", "protect_two", "protect_one_business", "protect_two_business",
      "exact_match",
    ].map((id) => ({
      id,
      name: "JussPay additional app",
      offerConfigured: false,
      purchaseStatus: "unavailable",
      providerAvailabilityVerified: false,
      unitAmount: 9999,
    }));
    const expanded = [...fixture(), ...extra];
    const projected = parseCatalog(expanded);
    expect(projected).toHaveLength(billingProducts.length);
    expect(projected?.map((p) => p.id)).toEqual(billingProducts.map((p) => p.id));
    expect(projected?.find((p) => p.id === "protect_one")).toBeUndefined();
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(expanded)));
    expect((await readCatalog(request)).state).toBe("catalog-observed");
  });
  it("rejects duplicate, malformed and unrecognized newer catalog entries", () => {
    const extended = { id: "protect_one", name: "Protect One", offerConfigured: false,
      purchaseStatus: "unavailable", providerAvailabilityVerified: false };
    expect(parseCatalog([...fixture(), extended, extended])).toBeNull();
    expect(parseCatalog([...fixture(), { ...extended, providerAvailabilityVerified: true }])).toBeNull();
    expect(parseCatalog([...fixture(), { ...extended, purchaseStatus: "ready" }])).toBeNull();
    expect(parseCatalog([...fixture(), { ...extended, id: "invented-app" }])).toBeNull();
    expect(parseCatalog([...fixture().slice(1), extended])).toBeNull();
  });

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
