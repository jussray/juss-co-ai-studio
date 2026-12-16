import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BillingCatalogPanel } from "@/components/billing-catalog-panel";
import { pageHead } from "@/lib/content";
const faq = [
  {
    q: "Who built these projects?",
    a: "Jussray built the Juss & Co ecosystem. This site presents public project information and editorial introductions.",
  },
  {
    q: "What is Juss & Co?",
    a: "Juss & Co is a creative technology ecosystem building AI systems, products, brands, and experiences. This journal follows its public AI builds.",
  },
  {
    q: "Which AI projects are featured?",
    a: "Founder Control Room, Chief AI Machine, PromptOS, SolContinuity, the Se’kret Bip family, StoryEngine, JussPay, Make Video and Make Image. The showcase uses an explicit public-source allowlist.",
  },
  {
    q: "Are these products all live?",
    a: "Launch status is not established for the whole portfolio. Public code activity is not a launch announcement.",
  },
  {
    q: "Can I try the original systems here?",
    a: "No. Local previews are generic instruction-design and decision-review examples. Optional AI answers use the separate site guide when approved, not the original private systems.",
  },
  {
    q: "How can customers, partners, or investors reach Juss & Co?",
    a: "Use the custom AI build inquiry form at /build-with-us, or visit jussco.company. An inquiry starts a review; it is not a booking or delivery commitment.",
  },
];
export const Route = createFileRoute("/about")({
  head: () => ({
    ...pageHead(
      "About Jussray & the AI Ecosystem",
      "Learn about Jussray’s founder-built AI ecosystem, what this site shows, and how founders and partners can explore working with Juss & Co.",
      { path: "/about" },
    ),
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
    ],
  }),
  component: About,
});
function About() {
  return (
    <div className="container-page page-content">
      <div className="page-heading">
        <div className="eyebrow">Create · Build · Launch · Grow · Protect</div>
        <h1>About Juss & Co: Technology, with a human reason.</h1>
        <p>
          Building intelligent products and beautiful experiences for a more creative, free, and
          abundant life.
        </p>
      </div>
      <img
        src="/images/juss-world.jpg"
        className="article-cover"
        alt="Juss & Co celestial mountains and illuminated lake"
      />
      <div className="project-detail-grid">
        <section>
          <h2 className="section-title">One world. Many possibilities.</h2>
          <p className="intro-copy">
            This is the AI build journal for Juss & Co. A place for curious minds to follow the
            projects, understand the ideas, and see the work without the jargon.
          </p>
          <p className="intro-copy">
            Readers can learn. Customers can explore. Partners and investors can inspect the public
            trail and start a conversation about what comes next.
          </p>
          <div className="hero-actions">
            <Button asChild>
              <a href="https://jussco.company" target="_blank" rel="noreferrer">
                Meet the company <ArrowUpRight />
              </a>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/projects">
                Explore the work <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </section>
        <section className="faq">
          <h2 className="section-title">A few clear answers.</h2>
          {faq.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
              {f.q === "How can customers, partners, or investors reach Juss & Co?" && (
                <Link to="/build-with-us" className="text-link">
                  Send a build inquiry →
                </Link>
              )}
            </details>
          ))}
        </section>
      </div>
      <BillingCatalogPanel />
    </div>
  );
}
