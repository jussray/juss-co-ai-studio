export const catalogUrl = "https://jusspay.jussco.company/catalog";
export const billingProducts = [
  { id: "promptos", name: "PromptOS" },
  { id: "chief", name: "Chief AI Machine" },
  { id: "thinktank", name: "ThinkTank" },
  { id: "sol", name: "SolContinuity" },
  { id: "fcr", name: "Founder Control Room" },
] as const;

type Offer = {
  id: string;
  name: string;
  offerConfigured: boolean;
  purchaseStatus: "unavailable" | "requires_provider_validation";
  providerAvailabilityVerified: false;
};

export function parseCatalog(value: unknown): Offer[] | null {
  if (!Array.isArray(value) || value.length !== billingProducts.length) return null;
  const offers = new Map<string, Offer>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const product = billingProducts.find((p) => p.id === entry.id);
    if (!product || offers.has(product.id)) return null;
    if (typeof entry.offerConfigured !== "boolean" || entry.providerAvailabilityVerified !== false)
      return null;
    if (
      entry.purchaseStatus !== "unavailable" &&
      entry.purchaseStatus !== "requires_provider_validation"
    )
      return null;
    if (entry.purchaseStatus === "requires_provider_validation" && !entry.offerConfigured)
      return null;
    offers.set(product.id, {
      ...product,
      offerConfigured: entry.offerConfigured,
      purchaseStatus: entry.purchaseStatus,
      providerAvailabilityVerified: false,
    });
  }
  return billingProducts.map((p) => offers.get(p.id)!);
}

const unavailable = () => ({
  state: "unavailable" as const,
  observedAt: null,
  offers: [] as Offer[],
});

export async function readCatalog(request: typeof fetch = fetch) {
  try {
    const response = await request(catalogUrl, {
      method: "GET",
      credentials: "omit",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok || !response.body) return unavailable();
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let raw = "";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 32768) {
          await reader.cancel();
          return unavailable();
        }
        raw += decoder.decode(value, { stream: true });
      }
      raw += decoder.decode();
    } catch (error) {
      await reader.cancel().catch(() => undefined);
      throw error;
    } finally {
      reader.releaseLock();
    }
    const offers = parseCatalog(JSON.parse(raw));
    return offers
      ? { state: "catalog-observed" as const, observedAt: new Date().toISOString(), offers }
      : unavailable();
  } catch {
    return unavailable();
  }
}
