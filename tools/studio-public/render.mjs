import { publicPortfolio } from "./portfolio.mjs";
import { evidenceAnswer, founderAnswer } from "../../src/lib/search-answers.ts";
import { articles, notesOrigin, pageHead, projects } from "../../src/lib/content.ts";
import {
  articleData,
  articleSearchTitle,
  breadcrumbData,
  collectionData,
  jsonLd,
  projectData,
  projectSearchTitle,
  siteEntities,
} from "../../src/lib/search-content.ts";

const text = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const href = (url, label, klass = "") =>
  "<a" +
  (klass ? ' class="' + text(klass) + '"' : "") +
  ' href="' +
  text(url) +
  '">' +
  text(label) +
  "</a>";
const img =
  '<img class="article-cover" src="/images/juss-world.jpg" alt="A star-lit lake and mountains">';
const intro = (title, desc) =>
  '<div class="page-heading"><h1>' + text(title) + "</h1><p>" + text(desc) + "</p></div>";
const wrap = (html) => '<div class="container-page page-content">' + html + "</div>";
const nav = [
  ["/", "Home"],
  ["/projects", "Projects"],
  ["/journal", "Journal"],
  ["/about", "About"],
  ["/newsletter", "Newsletter"],
];
const navHtml = nav.map(([url, label]) => href(url, label)).join("");
const projectPath = (p) => "/projects/" + p.slug;
const articlePath = (p) => "/journal/" + p.slug;
const list = (entries, route, title) =>
  '<ul class="public-card-grid">' +
  entries
    .map(
      (p) => "<li><h2>" + href(route(p), title(p)) + "</h2><p>" + text(p.description) + "</p></li>",
    )
    .join("") +
  "</ul>";
const pList = (entries) => list(entries, projectPath, (p) => p.name);
const aList = () => list(articles, articlePath, (p) => p.title);
const leafNav = (section, name) =>
  '<nav aria-label="Breadcrumb" class="public-crumb">' +
  href("/", "Home") +
  " / " +
  href("/" + section, name) +
  "</nav>";
// Static equivalent of ClearAnswers: shared copy, same public links, no runtime bundle.
function clearAnswers(answers) {
  const sections = answers.map(
    ({ q, a, to, link }) =>
      '<section class="mb-6"><h3 class="text-lg text-primary mb-2">' +
      text(q) +
      '</h3><p class="intro-copy">' +
      text(a) +
      "</p>" +
      href(to, link + " →") +
      "</section>",
  );
  return (
    '<section class="section faq" aria-label="Clear answers"><h2 class="section-title">A few clear answers.</h2>' +
    sections.join("") +
    "</section>"
  );
}

const dataTag = (data) =>
  '<script type="application/ld+json">' + jsonLd(data).children + "</script>";

function document({ path, title, description, body, data = [], article = false, missing = false }) {
  const head = pageHead(title, description, {
    path: missing ? undefined : path,
    noindex: missing,
    type: article ? "article" : "website",
    image: missing ? undefined : "/images/juss-world.jpg",
  });
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    head.meta
      .map((tag) =>
        tag.title
          ? "<title>" + text(tag.title) + "</title>"
          : "<meta " +
            (tag.name ? 'name="' + text(tag.name) : 'property="' + text(tag.property)) +
            '" content="' +
            text(tag.content) +
            '">',
      )
      .join("") +
    head.links.map((tag) => '<link rel="canonical" href="' + text(tag.href) + '">').join("") +
    '<link rel="stylesheet" href="/notes.css"><link rel="icon" href="/favicon.ico">' +
    (missing ? "" : [siteEntities, ...data].map(dataTag).join("")) +
    '</head><body><a class="public-skip" href="#main">Skip to content</a><header class="public-header"><div class="container-page">' +
    href("/", "Juss & Co Field Notes", "brand-name") +
    '<nav aria-label="Primary">' +
    navHtml +
    '</nav></div></header><main id="main">' +
    body +
    '</main><footer class="container-page public-footer">Public edition · ' +
    href("https://jussco.company", "Juss & Co") +
    " · " +
    href("https://github.com/Jussray", "Public source") +
    "</footer></body></html>"
  );
}

export function renderPages() {
  for (const entry of [...articles, ...publicPortfolio]) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug)) throw new Error("Invalid public slug");
  }
  const pages = new Map();
  function add(path, title, description, body, data, article = false) {
    if (pages.has(path)) throw new Error("Duplicate public path: " + path);
    pages.set(path, document({ path, title, description, body, data, article }));
  }
  add(
    "/",
    "AI Projects & Field Notes",
    "Explore Jussray’s founder-built AI projects and original Juss & Co Field Notes.",
    '<section class="home-hero"><img class="hero-picture" src="/images/juss-world.jpg" alt="Star-filled sky over an alpine lake"><div class="container-page"><div class="hero-copy"><p class="eyebrow">The Juss & Co build journal</p><h1>Juss & Co.<br>Ideas into AI.<br><em>AI into possibility.</em></h1><p>Real builds. Clear ideas. A front-row seat to the AI tools and creative worlds we’re bringing to life.</p><div class="hero-actions">' +
      href("/projects", "Explore the builds", "public-button") +
      href("/journal", "Read the journal", "public-button") +
      "</div></div></div></section>" +
      wrap(
        '<h2 class="section-title">Meet the builds.</h2>' +
          pList(projects) +
          href("/projects", "See the full project directory", "public-button") +
          '<h2 class="section-title">From the journal.</h2>' +
          aList(),
      ),
  );
  add(
    "/about",
    "About Jussray & the AI Ecosystem",
    "Learn about the founder-built Juss & Co ecosystem.",
    wrap(
      intro("Technology, with a human reason.", "An AI build journal from Juss & Co.") +
        img +
        clearAnswers([founderAnswer, evidenceAnswer]),
    ),
  );
  add(
    "/journal",
    "AI Field Notes & Build Journal",
    "Original Field Notes from the Juss & Co build journal.",
    wrap(intro("The journal.", "Read the original Field Notes.") + aList()),
    [collectionData("journal")],
  );
  add(
    "/projects",
    "Founder-Built AI Projects",
    "Explore public project information from Juss & Co.",
    wrap(
      intro(
        "The builds.",
        "Explore the Juss & Co portfolio. A listing is not a launch announcement.",
      ) + pList(publicPortfolio),
    ),
    [collectionData("projects", publicPortfolio)],
  );
  add(
    "/newsletter",
    "Juss & Co Newsletter",
    "Read the external Juss & Co newsletter publication.",
    wrap(
      intro("The newsletter.", "This public edition doesn’t collect email addresses.") +
        href(
          "https://jussnco-newsletter.beehiiv.com/",
          "Visit the Juss & Co publication",
          "public-button",
        ),
    ),
  );
  for (const a of articles) {
    const story = a.sections
      .map((s) => "<section><h2>" + text(s.title) + "</h2><p>" + text(s.text) + "</p></section>")
      .join("");
    add(
      articlePath(a),
      articleSearchTitle(a),
      a.description,
      wrap(
        '<article class="prose">' +
          leafNav("journal", "The journal") +
          intro(a.title, a.description) +
          "<p>" +
          text(a.category) +
          " · Juss & Co Notes Desk · " +
          text(a.read) +
          "</p>" +
          img +
          story +
          "</article>",
      ),
      [articleData(a), breadcrumbData("journal", a.title, a.slug)],
      true,
    );
  }
  for (const p of publicPortfolio) {
    if (p.repo !== null && !/^[A-Za-z0-9_-]+$/.test(p.repo))
      throw new Error("Invalid public repository");
    add(
      projectPath(p),
      projectSearchTitle(p),
      p.description,
      wrap(
        '<article class="prose">' +
          leafNav("projects", "All builds") +
          intro(p.name, p.description) +
          '<p class="eyebrow">' +
          text(p.status) +
          "</p><p>" +
          text(p.purpose) +
          "</p><p>This page does not verify the original product runtime or payment availability.</p>" +
          (p.repo === null
            ? ""
            : "<p>" + href("https://github.com/Jussray/" + p.repo, "View public source") + "</p>") +
          "</article>",
      ),
      [projectData(p), breadcrumbData("projects", p.name, p.slug)],
    );
  }
  return pages;
}

export function renderNotFound() {
  return document({
    title: "Page not found",
    description: "This page isn’t available in public Notes.",
    missing: true,
    body: wrap(
      intro("Page not found", "This page isn’t available in public Notes.") +
        href("/", "Back to Notes", "public-button"),
    ),
  });
}

export function renderDiscovery(pages) {
  const urls = [...pages.keys()].map((path) => notesOrigin + path);
  return {
    sitemap:
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map((url) => "<url><loc>" + text(url) + "</loc></url>").join("") +
      "</urlset>\n",
    robots:
      "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /account\nDisallow: /lab\nDisallow: /auth\nSitemap: " +
      notesOrigin +
      "/sitemap.xml\n",
    llms:
      "# Juss & Co AI Field Notes\n\nPublic journal and project descriptions. Not proof of launch, sign-in or payments.\n\n" +
      urls.map((url) => "- " + url).join("\n") +
      "\n",
  };
}
