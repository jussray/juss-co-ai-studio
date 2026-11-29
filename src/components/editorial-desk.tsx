import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { projects } from "@/lib/content";
import { draftEditorial } from "@/lib/editorial.functions";

export function EditorialDesk() {
  const request = useServerFn(draftEditorial);
  const [slug, setSlug] = useState<string>(projects[0].slug);
  const [result, setResult] = useState<Awaited<ReturnType<typeof draftEditorial>> | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <section className="section" aria-labelledby="editorial-desk">
      <div className="eyebrow">From source to story</div>
      <h2 className="section-title" id="editorial-desk">
        The editorial desk.
      </h2>
      <p className="intro-copy">
        Generate a source-linked draft from current public GitHub activity. No private data, model
        credits, or automatic publishing.
      </p>
      <div className="chat-panel">
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending) return;
            setPending(true);
            setResult(null);
            setError("");
            try {
              setResult(await request({ data: { slug } }));
            } catch {
              setError("Draft unavailable. Try again later.");
            } finally {
              setPending(false);
            }
          }}
        >
          <label className="block" htmlFor="editorial-project">
            Project
          </label>
          <select
            className="search-input"
            id="editorial-project"
            value={slug}
            disabled={pending}
            onChange={(event) => {
              setSlug(event.target.value);
              setResult(null);
              setError("");
            }}
          >
            {projects.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={pending}>
            {pending ? "Checking public source…" : "Prepare build-note drafts"}
          </Button>
        </form>
        <div aria-live="polite">
          {error && (
            <p role="alert" className="error-note">
              {error}
            </p>
          )}
          {result?.status === "unavailable" && <p className="error-note">{result.reason}</p>}
          {result?.status === "draft" && (
            <div className="space-y-4 mt-6">
              <p className="newsletter-disclosure">
                Unpublished. Source observed {result.observedAt} (UTC).
              </p>
              <label className="block" htmlFor="newsletter-draft">
                Newsletter / journal draft
              </label>
              <textarea
                id="newsletter-draft"
                className="search-input w-full min-h-48"
                readOnly
                value={result.newsletter}
              />
              <label className="block" htmlFor="social-draft">
                Social / Posting Council review draft
              </label>
              <textarea
                id="social-draft"
                className="search-input w-full min-h-32"
                readOnly
                value={result.social}
              />
              <p className="newsletter-disclosure">
                Review product facts and brand references before sharing. These drafts have not been
                sent to a provider or Posting Council.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
