import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { articles, pageHead, projects } from "@/lib/content";

describe("Public editorial SEO", () => {
  it("sets article metadata and a canonical public URL", () => {
    const story = articles[0];
    if (!story) throw new Error("Expected at least one published journal story");
    const path = `/journal/${story.slug}`;
    const url = `https://notes.jussco.company${path}`;
    const head = pageHead(story.title, story.description, { type: "article", path });
    expect(head.meta).toContainEqual({ property: "og:type", content: "article" });
    expect(head.meta).toContainEqual({ property: "og:url", content: url });
    expect(head.links).toContainEqual({ rel: "canonical", href: url });
    expect(head.meta.filter((tag) => tag.property === "og:type")).toHaveLength(1);
  });

  it("defaults non-article pages to website metadata", () => {
    expect(pageHead("Home", "Public home", { path: "/" }).meta).toContainEqual({
      property: "og:type",
      content: "website",
    });
  });

  it("lists only the explicit public routes and published catalog entries", () => {
    const sitemap = readFileSync("public/sitemap.xml", "utf8");
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    const paths = [
      "/",
      "/about",
      "/journal",
      "/projects",
      "/newsletter",
      "/lab",
      "/build-with-us",
      "/try",
      ...articles.map((article) => `/journal/${article.slug}`),
      ...projects.map((project) => `/projects/${project.slug}`),
    ];
    expect(urls.sort()).toEqual(paths.map((path) => `https://notes.jussco.company${path}`).sort());
    expect(readFileSync("public/robots.txt", "utf8")).toContain(
      "Sitemap: https://notes.jussco.company/sitemap.xml",
    );
  });

  it("does not attach competing Open Graph metadata to the root layout", () => {
    const root = readFileSync("src/routes/__root.tsx", "utf8");
    expect(root).not.toMatch(/property: "og:(title|description|type)"/);
  });

  it("uses the article metadata for story routes and does not skip the Lab heading level", () => {
    expect(readFileSync("src/routes/journal.$slug.tsx", "utf8")).toContain('type: "article"');
    expect(readFileSync("src/routes/lab.tsx", "utf8")).toContain(
      "<h2>A different point of view.</h2>",
    );
  });

  it("links to the verified Beehiiv publication without enabling local email collection", () => {
    const site = readFileSync("src/components/site.tsx", "utf8");
    const band = site
      .split("export function NewsletterBand()")[1]
      ?.split("export function SectionHeading")[0];
    expect(band).toBeDefined();
    expect(band).toContain('href="https://jussnco-newsletter.beehiiv.com/"');
    expect(band).toContain("Notes does not collect newsletter email addresses");
    expect(band).not.toContain("<form");
    expect(band).not.toContain("<input");
    const page = readFileSync("src/routes/newsletter.tsx", "utf8");
    expect(page).toContain("<NewsletterBand />");
    expect(page).not.toContain("subscriptions are not open yet");
  });
});
