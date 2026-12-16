import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/content";
import { NewsletterBand } from "@/components/site";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/newsletter")({
  head: () =>
    pageHead(
      "AI Newsletter & Field Notes",
      "Visit the Juss & Co Beehiiv publication for AI ideas and Field Notes. This site does not collect newsletter email addresses.",
      { path: "/newsletter" },
    ),
  component: Newsletter,
});
function Newsletter() {
  return (
    <>
      <div className="container-page page-heading">
        <div className="eyebrow">The next chapter</div>
        <h1>Newsletter: Good ideas deserve good company.</h1>
        <p>
          A home for AI ideas, honest project updates, and stories from the Juss & Co world. Visit
          our Beehiiv publication for newsletter updates.
        </p>
      </div>
      <NewsletterBand />
      <div className="container-page page-content">
        <h2 className="section-title">Until then, follow the work.</h2>
        <p className="intro-copy">
          The journal and public GitHub repositories are open. Explore what’s taking shape.
        </p>
        <div className="hero-actions">
          <Button asChild>
            <Link to="/journal">Read the journal →</Link>
          </Button>
          <Button variant="outline" asChild>
            <a href="https://github.com/Jussray" target="_blank" rel="noreferrer">
              Follow on GitHub ↗
            </a>
          </Button>
        </div>
      </div>
    </>
  );
}
