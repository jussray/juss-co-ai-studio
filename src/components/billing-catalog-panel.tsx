import { useState } from "react";
import { useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { checkBillingCatalog } from "@/lib/jusspay-catalog.functions";

export function BillingCatalogPanel() {
  const hydrated = useHydrated();
  const check = useServerFn(checkBillingCatalog);
  const [result, setResult] = useState<Awaited<ReturnType<typeof checkBillingCatalog>> | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  return (
    <section className="section" aria-labelledby="billing-catalog-heading">
      <div className="eyebrow">Commercial transparency</div>
      <h2 className="section-title" id="billing-catalog-heading">
        Product offer status.
      </h2>
      <p className="intro-copy">
        Read the JussPay subscription catalog. An observed configuration is not an approved
        purchase, verified payment capability, or proof of entitlement delivery.
      </p>
      <Button
        variant="outline"
        disabled={!hydrated || pending}
        onClick={async () => {
          setPending(true);
          setResult(null);
          setError(false);
          try {
            setResult(await check());
          } catch {
            setError(true);
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? "Checking catalog…" : "Check offer status"}
      </Button>
      <div aria-live="polite" className="mt-4 space-y-3">
        {(error || result?.state === "unavailable") && (
          <p className="error-note">
            Catalog unavailable. Offer and payment readiness are unknown.
          </p>
        )}
        {result?.state === "catalog-observed" && (
          <>
            <p className="newsletter-disclosure">
              Catalog observed {result.observedAt} (UTC). Provider availability not verified.
            </p>
            {result.offers.map((offer) => (
              <div className="detail-note" key={offer.id}>
                <strong>{offer.name}</strong>
                <p>
                  {offer.offerConfigured ? "Offer configured" : "Offer not configured"} ·{" "}
                  {offer.purchaseStatus === "unavailable"
                    ? "Purchase unavailable"
                    : "Requires provider validation"}
                </p>
              </div>
            ))}
          </>
        )}
      </div>
      <p className="newsletter-disclosure mt-4">
        No checkout, credentials, charges, or customer data are handled by this reader.
      </p>
    </section>
  );
}
