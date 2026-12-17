import { publicDomain } from "./domain-policy.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { articles, notesOrigin, projects } from "../../src/lib/content.ts";
import { evidenceAnswer, founderAnswer } from "../../src/lib/search-answers.ts";
import { publicPortfolio } from "./portfolio.mjs";
import { renderDiscovery, renderNotFound, renderPages } from "./render.mjs";

const pages = renderPages();

test("only approved reading surfaces are emitted, with all current article and project slugs", () => {
  assert.deepEqual(
    new Set(pages.keys()),
    new Set([
      "/",
      "/about",
      "/projects",
      "/journal",
      "/newsletter",
      ...articles.map((a) => "/journal/" + a.slug),
      ...publicPortfolio.map((p) => "/projects/" + p.slug),
    ]),
  );
  for (const path of [
    "/auth",
    "/account",
    "/lab",
    "/api/public/github-webhook",
    "/build-with-us",
    "/try",
  ]) {
    assert.equal(pages.has(path), false, path);
  }
});

test("each page has canonical metadata, no executable JS, no forms, and only working internal links", () => {
  for (const [path, html] of pages) {
    assert.ok(html.includes('<link rel="canonical" href="' + notesOrigin + path + '">'), path);
    assert.doesNotMatch(
      html,
      /<form\b|<iframe\b|<script(?! type="application\/ld\+json">)|<input\b|javascript:|SUPABASE_SERVICE_ROLE_KEY/i,
    );
    for (const match of html.matchAll(/<a[^>]* href="(\/[^"]*)"/g))
      assert.ok(pages.has(match[1]), match[1]);
    for (const match of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) {
      assert.doesNotThrow(() => JSON.parse(match[1]));
    }
  }
});

test("original journal sections survive with no fabricated authored timestamps", () => {
  for (const a of articles) {
    const html = pages.get("/journal/" + a.slug);
    assert.equal((html.match(/<section>/g) ?? []).length, a.sections.length);
    assert.doesNotMatch(html, /datePublished|dateModified/);
  }
});

test("sitemap includes only emitted canonical pages and custom 404 does not index", () => {
  const { sitemap, robots, llms } = renderDiscovery(pages);
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]),
    [...pages.keys()].map((path) => notesOrigin + path),
  );
  assert.match(robots, /Disallow: \/api\//);
  assert.doesNotMatch(llms, /\/lab|\/auth/);
  const missing = renderNotFound();
  assert.match(missing, /name="robots" content="noindex"/);
  assert.doesNotMatch(missing, /rel="canonical"/);
});

test("static About uses the shared public answers and their public links", () => {
  const html = pages
    .get("/about")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
  assert.ok(html.includes('aria-label="Clear answers"'));
  for (const { q, a, to, link } of [founderAnswer, evidenceAnswer]) {
    assert.ok(html.includes(q), q);
    assert.ok(html.includes(a), q);
    assert.ok(html.includes('href="' + to + '">' + link + " →</a>"), q);
  }
});

test("the public directory preserves existing URLs, lists every approved identity once, and hides internal sources", () => {
  const index = pages.get("/projects");
  const itemList = [...index.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]
    .map((m) => JSON.parse(m[1]))
    .find((item) => item["@type"] === "CollectionPage").mainEntity.itemListElement;
  for (const p of projects) assert.ok(pages.has("/projects/" + p.slug));
  assert.deepEqual(
    itemList.map((item) => item.url),
    publicPortfolio.map((p) => notesOrigin + "/projects/" + p.slug),
  );
  const approvedSlugs = [
    "fcr",
    "chief",
    "promptos",
    "truth-compass",
    "truth-weaver",
    "exact-match-engine",
    "living-truth",
    "proof-core",
    "think-tank",
    "sol",
    "sleepwealth-agent",
    "storyengine",
    "sekret-bip",
    "bip-jr",
    "juss-beautiful-hair",
    "untold-stories",
    "sweats",
    "alexa-commerce-engine",
    "sync-party",
    "ayure",
    "jusspay",
    "solwealth",
    "moodboard",
    "visual-makeover",
    "lumora",
    "chatquest",
    "bip-and-seek",
    "jungle-jinx",
    "last-laugh",
  ];
  for (const slug of approvedSlugs)
    assert.ok(index.includes('href="/projects/' + slug + '"'), slug);
  assert.equal(new Set(publicPortfolio.map((p) => p.slug)).size, publicPortfolio.length);
  assert.equal(
    new Set(publicPortfolio.map((p) => p.name.toLowerCase())).size,
    publicPortfolio.length,
  );
  assert.match(pages.get("/"), /href="\/projects">See the full project directory/);
  assert.doesNotMatch(
    [...pages.values()].join("\n"),
    /jbh-private|Council-Bus|SUPABASE_SERVICE_ROLE_KEY/i,
  );
  for (const p of publicPortfolio.filter((p) => p.repo === null)) {
    assert.doesNotMatch(pages.get("/projects/" + p.slug), /View public source/);
  }
});

test("the release accepts only the bound public Notes hostname, or an isolated first upload", () => {
  const expected = {
    hostname: "notes.jussco.company",
    service: "jussco-notes-public",
    zone_name: "jussco.company",
    enabled: true,
    previews_enabled: false,
  };
  assert.equal(publicDomain({ success: true, result: [] }), "");
  assert.equal(publicDomain({ success: true, result: [expected] }), "https://notes.jussco.company");
  for (const result of [
    [{ ...expected, hostname: "jussco.company" }],
    [{ ...expected, enabled: false }],
    [{ ...expected, zone_name: "another.example" }],
    [{ ...expected, previews_enabled: true }],
    [expected, { ...expected, hostname: "other.jussco.company" }],
  ])
    assert.throws(() => publicDomain({ success: true, result }), /refusing deployment/);
  assert.throws(() => publicDomain({ success: false, result: [] }), /Cannot verify/);
});
