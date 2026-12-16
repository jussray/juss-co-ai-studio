import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { articles, pageHead, projects } from "@/lib/content";
import {
  articleData,
  breadcrumbData,
  collectionData,
  jsonLd,
  organizationId,
  projectData,
  siteEntities,
} from "@/lib/search-content";

describe("Public editorial SEO", () => {
  it("keeps collection entries limited to the public catalog", () => {
    for (const section of ["projects", "journal"] as const) {
      const entries = section === "projects" ? projects : articles;
      const data = collectionData(section);
      expect(data.mainEntity.itemListElement.map((item) => item.url)).toEqual(
        entries.map((entry) => `https://jussco-ai-fieldnotes.lovable.app/${section}/${entry.slug}`),
      );
      expect(data.mainEntity.itemListElement.map((item) => item.position)).toEqual(
        entries.map((_, index) => index + 1),
      );
    }
  });

  it("links article and breadcrumb identities to their own public page", () => {
    for (const article of articles) {
      const url = `https://jussco-ai-fieldnotes.lovable.app/journal/${article.slug}`;
      const data = articleData(article);
      expect(data.url).toBe(url);
      expect(data.mainEntityOfPage["@id"]).toBe(url);
      expect(data.publisher["@id"]).toBe(organizationId);
      expect(data).not.toHaveProperty("datePublished");
      expect(data).not.toHaveProperty("dateModified");
      expect(
        breadcrumbData("journal", article.title, article.slug).itemListElement.at(-1)?.item,
      ).toBe(url);
    }
    expect(siteEntities["@graph"].map((entity) => entity["@id"])).toContain(organizationId);
  });

  it("does not turn project source information into commercial readiness data", () => {
    for (const project of projects) {
      const data = projectData(project);
      expect(data.mainEntity["@type"]).toBe("CreativeWork");
      expect(data.mainEntity.creator.name).toBe("Jussray");
      expect(data.mainEntity).not.toHaveProperty("offers");
      expect(data.mainEntity).not.toHaveProperty("aggregateRating");
      expect(data.url).toBe(`https://jussco-ai-fieldnotes.lovable.app/projects/${project.slug}`);
    }
  });

  it("serializes JSON-LD without allowing script termination from content", () => {
    const input = { text: "</script><script>untrusted</script>" };
    const script = jsonLd(input);
    expect(script.children).not.toContain("<");
    expect(JSON.parse(script.children)).toEqual(input);
  });

  it("sets article metadata and a canonical public URL", () => {
    const story = articles[0];
    if (!story) throw new Error("Expected at least one published journal story");
    const path = `/journal/${story.slug}`;
    const url = `https://jussco-ai-fieldnotes.lovable.app${path}`;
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
    expect(urls.sort()).toEqual(
      paths.map((path) => `https://jussco-ai-fieldnotes.lovable.app${path}`).sort(),
    );
    expect(readFileSync("public/robots.txt", "utf8")).toContain(
      "Sitemap: https://jussco-ai-fieldnotes.lovable.app/sitemap.xml",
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
