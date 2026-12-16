import { test } from "node:test";
import assert from "node:assert/strict";
import { articles, notesOrigin, projects } from "../../src/lib/content.ts";
import { evidenceAnswer, founderAnswer } from "../../src/lib/search-answers.ts";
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
      ...projects.map((p) => "/projects/" + p.slug),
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
