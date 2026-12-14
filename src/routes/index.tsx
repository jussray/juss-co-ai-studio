import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  GitBranch,
  ShieldCheck,
  Sparkles,
  Lightbulb,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectCards, ArticleCards, NewsletterBand, SectionHeading } from "@/components/site";
import { pageHead } from "@/lib/content";
export const Route = createFileRoute("/")({
  head: () => ({
    ...pageHead(
      "AI builds. Human possibilities.",
      "Explore Juss & Co AI projects, founder tools, prompt systems, and plain-English build notes from Jussray on GitHub.",
      { path: "/" },
    ),
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Juss & Co",
          description: "Creative technology, AI systems, brands, and experiences.",
          sameAs: ["https://jussco.company", "https://github.com/Jussray"],
        }),
      },
    ],
  }),
  component: Home,
});
function Home() {
  return (
    <>
      <section className="home-hero">
        <img
          className="hero-picture"
          src="/images/juss-world.jpg"
          alt="A luminous alpine lake under a star-filled sky in the Juss & Co world"
          fetchPriority="high"
        />
        <div className="container-page">
          <div className="hero-copy fade-in">
            <div className="eyebrow">The Juss & Co build journal</div>
            <h1>
              Juss & Co.
              <br />
              Ideas into AI.
              <br />
              <em>AI into possibility.</em>
            </h1>
            <p>
              Real builds. Clear ideas. A front-row seat to the AI tools and creative worlds we’re
              bringing to life.
            </p>
            <div className="hero-actions">
              <Button size="lg" asChild>
                <Link to="/projects">
                  Explore the builds <ArrowUpRight />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link to="/journal">
                  Read the journal <ArrowRight />
                </Link>
              </Button>
            </div>
            <div className="hero-footnote">
              <span className="status-dot" /> Building in public <span className="mx-2">/</span>
              <GitBranch className="size-3" /> Jussray on GitHub
            </div>
          </div>
        </div>
        <div className="hero-caption">Create · Build · Launch · Grow · Protect</div>
      </section>
      <div className="signal-strip">
        <div className="container-page signal-inner">
          <p>BIG IDEAS. SIMPLE WORDS. REAL WORK.</p>
          <div className="signal-items">
            <span>
              <Sparkles /> AI, made useful
            </span>
            <span>
              <Lightbulb /> Founder-led
            </span>
            <span>
              <ShieldCheck /> Proof over promises
            </span>
          </div>
        </div>
      </div>
      <section className="section">
        <div className="container-page">
          <SectionHeading eyebrow="Inside the ecosystem" title="Meet the builds.">
            <Link to="/projects" className="text-link">
              All projects <ArrowRight />
            </Link>
          </SectionHeading>
          <ProjectCards />
        </div>
      </section>
      <section className="section journal-band">
        <div className="container-page">
          <SectionHeading
            eyebrow="Notes from the journey"
            title="The thinking behind the building."
          >
            <Link to="/journal" className="text-link">
              The journal <ArrowRight />
            </Link>
          </SectionHeading>
          <ArticleCards />
        </div>
      </section>
      <section className="section">
        <div className="container-page">
          <SectionHeading eyebrow="Collaboration" title="Explore working together.">
            <Link to="/build-with-us" className="text-link">
              Ask for a custom AI build <ArrowRight />
            </Link>
          </SectionHeading>
          <p className="intro-copy">
            Have a problem worth solving? Founders and partners can share an idea for a custom AI
            build. Start small: the people it helps, the work it improves, and the next step you
            need.
          </p>
          <Link to="/try" className="text-link mt-5">
            Try PromptOS and Chief concepts first <ArrowRight />
          </Link>
        </div>
      </section>
      <NewsletterBand />
    </>
  );
}
