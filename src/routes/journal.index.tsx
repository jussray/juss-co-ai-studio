import { collectionData, jsonLd } from "@/lib/search-content";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EditorialDesk } from "@/components/editorial-desk";
import { ArticleCards, NewsletterBand } from "@/components/site";
import { articles, pageHead } from "@/lib/content";
export const Route = createFileRoute("/journal/")({
  head: () => ({
    ...pageHead(
      "AI Field Notes & Build Journal",
      "Read original /gossipgirl-style Field Notes about AI ideas, clearer prompts and public build evidence, without exposing proprietary mechanics.",
      { path: "/journal" },
    ),
    scripts: [jsonLd(collectionData("journal"))],
  }),
  component: Journal,
});
function Journal() {
  const [category, setCategory] = useState("All stories");
  const [search, setSearch] = useState("");
  const items = articles.filter(
    (a) =>
      (category === "All stories" || a.category === category) &&
      `${a.title} ${a.description}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="container-page">
        <div className="page-heading">
          <div className="eyebrow">The build journal</div>
          <h1>AI Field Notes: Big ideas. Simple words.</h1>
          <p>
            What we’re building, what we’re learning, and where AI meets real life. No jargon
            required.
          </p>
        </div>
        <div className="page-content">
          <div className="filters">
            {["All stories", "Build notes", "AI, made simple", "Founder thinking"].map((c) => (
              <Button
                key={c}
                size="sm"
                variant={category === c ? "default" : "outline"}
                onClick={() => setCategory(c)}
                aria-pressed={category === c}
              >
                {c}
              </Button>
            ))}
            <input
              className="search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a story…"
              aria-label="Search stories"
            />
          </div>
          {items.length ? (
            <ArticleCards items={items} />
          ) : (
            <p className="empty-state">No stories match. Try another word.</p>
          )}
          <EditorialDesk />
        </div>
      </div>
      <NewsletterBand />
    </>
  );
}
