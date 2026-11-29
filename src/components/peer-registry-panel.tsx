import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { checkPeerRegistry } from "@/lib/peer-registry.functions";

export function PeerRegistryPanel() {
  const check = useServerFn(checkPeerRegistry);
  const [result, setResult] = useState<Awaited<ReturnType<typeof checkPeerRegistry>> | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  return (
    <section className="section" aria-labelledby="peer-registry-heading">
      <div className="eyebrow">Independent systems</div>
      <h2 className="section-title" id="peer-registry-heading">
        The connected ecosystem.
      </h2>
      <p className="intro-copy">
        Check public connection metadata for the four standalone peers. Discovery does not prove
        runtime health, access, or execution.
      </p>
      <Button
        variant="outline"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(false);
          setResult(null);
          try {
            setResult(await check());
          } catch {
            setError(true);
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? "Checking registry…" : "Check peer registry"}
      </Button>
      <div aria-live="polite" className="mt-4 space-y-3">
        {(error || result?.state === "unavailable") && (
          <p className="error-note">
            Registry metadata is unavailable or does not match the expected contract. Runtime status
            unknown.
          </p>
        )}
        {result?.state === "metadata-observed" && (
          <>
            <p className="newsletter-disclosure">
              Registry metadata observed {result.observedAt} (UTC). No transport invoked.
            </p>
            {result.peers.map((peer) => (
              <div className="detail-note" key={peer.name}>
                <strong>{peer.name}</strong>
                <p>
                  {peer.auth ? "Protected read bridge" : "Public read-only transport"} · Runtime not
                  verified
                </p>
              </div>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
