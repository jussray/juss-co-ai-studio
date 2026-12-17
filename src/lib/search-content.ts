import { articles, notesOrigin, projects } from "./content.ts";

// Public editorial facts only: no runtime assertions, offers, or generated dates.
export const organizationId = `${notesOrigin}/#organization`;
export const websiteId = `${notesOrigin}/#website`;
export const siteEntities = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: "Juss & Co",
      url: notesOrigin,
      description: "A founder-built creative technology and AI ecosystem.",
      sameAs: ["https://jussco.company", "https://github.com/Jussray"],
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: "Juss & Co AI Field Notes",
      url: notesOrigin,
      publisher: { "@id": organizationId },
      inLanguage: "en",
    },
  ],
};

export function jsonLd(data: object) {
  return { type: "application/ld+json", children: JSON.stringify(data).replace(/</g, "\\u003c") };
}

export function breadcrumbData(section: "projects" | "journal", name: string, slug: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${notesOrigin}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: section === "projects" ? "Projects" : "Journal",
        item: `${notesOrigin}/${section}`,
      },
      { "@type": "ListItem", position: 3, name, item: `${notesOrigin}/${section}/${slug}` },
    ],
  };
}

export function collectionData(
  section: "projects" | "journal",
  projectEntries: readonly { name: string; slug: string }[] = projects,
) {
  const entries =
    section === "projects"
      ? projectEntries.map((p) => ({ name: p.name, slug: p.slug }))
      : articles.map((a) => ({ name: a.title, slug: a.slug }));
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${notesOrigin}/${section}#page`,
    url: `${notesOrigin}/${section}`,
    name: section === "projects" ? "Founder-Built AI Projects" : "AI Field Notes & Build Journal",
    isPartOf: { "@id": websiteId },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: entries.map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: entry.name,
        url: `${notesOrigin}/${section}/${entry.slug}`,
      })),
    },
  };
}

const projectTopics: Record<string, string> = {
  fcr: "Founder Missions & Approvals",
  chief: "Executive Decision Review",
  promptos: "Prompt & Instruction Design",
  sol: "Application Continuity",
  "sekret-bip": "Wellness & Creative Expression Project",
  "sekret-bip-parents": "Parent Experience Project",
  "sekret-bip-companions": "Companion Experience Project",
  storyengine: "Creative Storytelling Project",
  jusspay: "Payment Infrastructure Project",
  "make-video": "Video Creation Project",
  "make-image": "Image Creation Project",
};
export function projectSearchTitle(project: { name: string; slug: string }) {
  return `${project.name}: ${projectTopics[project.slug] ?? "Juss & Co Project"}`;
}
export function projectData(project: { name: string; slug: string; description: string }) {
  const url = `${notesOrigin}/projects/${project.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#page`,
    url,
    name: project.name,
    description: project.description,
    isPartOf: { "@id": websiteId },
    mainEntity: {
      "@type": "CreativeWork",
      "@id": `${url}#project`,
      name: project.name,
      description: project.description,
      creator: { "@type": "Person", name: "Jussray", url: "https://github.com/Jussray" },
    },
  };
}

const articleTopics: Record<string, string> = {
  "from-thought-to-living-work": "From AI Idea to a Useful First Step",
  "better-prompts-less-guesswork": "Clearer AI Prompts, Less Guesswork",
  "building-in-public-with-proof": "Building in Public: Evidence Over Claims",
};
export function articleSearchTitle(article: (typeof articles)[number]) {
  return articleTopics[article.slug] ?? article.title;
}
export function articleData(article: (typeof articles)[number]) {
  const url = `${notesOrigin}/journal/${article.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    headline: article.title,
    description: article.description,
    author: {
      "@type": "Organization",
      name: "Juss & Co Notes Desk",
      url: "https://github.com/Jussray",
    },
    publisher: { "@id": organizationId },
    articleSection: article.category,
    isPartOf: { "@id": websiteId },
  };
}
