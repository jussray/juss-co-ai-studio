import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareFieldNote } from "./field-note.mjs";

const note = {
  title: "A build note",
  text: "A draft <script> & review.",
  source: { repo: "juss-co-ai-studio", sha: "a".repeat(40), observedAt: "2026-12-01T00:00:00Z" },
};
const now = Date.parse("2026-12-01T01:00:00Z");
const allowed = ["juss-co-ai-studio"];
const prepare = (input = note, opts = {}) =>
  prepareFieldNote(input, { allowedRepos: allowed, now, ...opts });

test("produces only an edition and explicit draft status for the existing pipeline", () => {
  const r = prepare();
  assert.equal(r.status, "draft");
  assert.deepEqual(Object.keys(r.edition), ["title", "html"]);
  assert.equal(r.edition.title, "A build note");
  assert.match(r.edition.html, /https:\/\/github\.com\/jussray\/juss-co-ai-studio\/commit\/a{40}/);
  assert.match(r.edition.html, /not proof of deployment/);
});
test("escapes markup and never accepts HTML as active content", () => {
  const r = prepare();
  assert.match(r.edition.html, /&lt;script&gt; &amp; review/);
  assert.doesNotMatch(r.edition.html, /<script>/);
});
test("rejects an unapproved repository or path injection", () => {
  for (const repo of ["private-repo", "../juss-co-ai-studio", "juss-co-ai-studio?x"]) {
    assert.throws(() => prepare({ ...note, source: { ...note.source, repo } }));
  }
});
test("rejects malformed, stale, and future evidence", () => {
  for (const source of [
    { ...note.source, sha: "abc" },
    { ...note.source, observedAt: "2026-11-29T00:00:00Z" },
    { ...note.source, observedAt: "2026-12-02T00:00:00Z" },
  ])
    assert.throws(() => prepare({ ...note, source }));
});
test("requires explicit allowlist and bounded plain text", () => {
  assert.throws(() => prepare(note, { allowedRepos: [] }));
  assert.throws(() => prepare({ ...note, title: "x".repeat(151) }));
  assert.throws(() => prepare({ ...note, text: "x".repeat(20001) }));
  assert.throws(() => prepare({ ...note, text: "   " }));
});
test("cannot turn input publication flags into a publication action", () => {
  const r = prepare({ ...note, status: "published", send: true, approvalId: "forged" });
  assert.equal(r.status, "draft");
  assert.equal(Object.hasOwn(r, "approvalId"), false);
  assert.equal(Object.hasOwn(r, "send"), false);
});
