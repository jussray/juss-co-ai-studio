import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareFieldNoteReview } from "./field-note-review.mjs";
import { prepareFieldNote } from "./field-note.mjs";
import { draftDigest } from "./draft-execution.mjs";
import { draftRequest } from "./drafts.mjs";
const now = Date.parse("2026-12-01T01:00:00Z");
const note = {
  title: "Synthetic note",
  text: "Reviewed example",
  source: { repo: "juss-co-ai-studio", sha: "a".repeat(40), observedAt: "2026-12-01T00:00:00Z" },
};
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const config = {
  segmentId: uuid(1),
  topicId: uuid(2),
  templateId: uuid(3),
  from: "editorial@jussco.company",
};
function setup(overrides = {}) {
  const calls = [];
  const http = async (url, opt) => {
    calls.push(url);
    assert.equal(new URL(url).hostname, "api.github.com");
    assert.equal(opt.method, "GET");
    assert.equal(new Headers(opt.headers).has("authorization"), false);
    return Response.json(
      url.includes("/commits/")
        ? { sha: note.source.sha }
        : { full_name: "jussray/" + note.source.repo, private: false, visibility: "public" },
    );
  };
  return {
    calls,
    options: { note, allowedRepos: [note.source.repo], config, now, http, ...overrides },
  };
}
test("review binds the exact draft digest and shows the full provider draft preview, without issuing approval", async () => {
  const s = setup(),
    r = await prepareFieldNoteReview(s.options);
  const { edition } = prepareFieldNote(note, s.options);
  assert.equal(r.state, "review_required");
  assert.deepEqual(r.decision, {
    action: "editorial-draft-create",
    provider: "resend",
    digest: await draftDigest("resend", edition, config),
  });
  assert.deepEqual(r.preview, draftRequest("resend", edition, config));
  assert.equal(r.preview.body.send, false);
  assert.equal(Object.hasOwn(r, "grant"), false);
  assert.equal(Object.hasOwn(r, "approvalId"), false);
  assert.equal(s.calls.length, 2);
});
test("changed note content or template yields a different digest", async () => {
  const s = setup(),
    a = await prepareFieldNoteReview(s.options),
    b = await prepareFieldNoteReview({ ...s.options, note: { ...note, text: "Changed text" } }),
    c = await prepareFieldNoteReview({ ...s.options, config: { ...config, templateId: uuid(4) } });
  assert.notEqual(a.decision.digest, b.decision.digest);
  assert.notEqual(a.decision.digest, c.decision.digest);
});
test("invalid or nonpublic evidence does not create a review request", async () => {
  const s = setup();
  assert.deepEqual(
    await prepareFieldNoteReview({
      ...s.options,
      note: { ...note, source: { ...note.source, observedAt: "2026-11-01T00:00:00Z" } },
    }),
    { state: "blocked" },
  );
  assert.equal(s.calls.length, 0);
  assert.deepEqual(
    await prepareFieldNoteReview({
      ...s.options,
      http: async () =>
        Response.json({
          full_name: "jussray/" + note.source.repo,
          private: true,
          visibility: "private",
        }),
    }),
    { state: "source_unverified" },
  );
});
test("unscoped or invalid provider configuration cannot request review", async () => {
  const s = setup();
  for (const bad of [
    { segmentId: config.segmentId, from: config.from },
    { ...config, from: "elsewhere@example.com" },
    { ...config, send: true },
  ])
    assert.deepEqual(await prepareFieldNoteReview({ ...s.options, config: bad }), {
      state: "blocked",
    });
  assert.equal(s.calls.length, 0);
});
test("rejects unknown note fields instead of approving a payload the sync endpoint will refuse", async () => {
  const s = setup();
  assert.deepEqual(await prepareFieldNoteReview({ ...s.options, note: { ...note, send: true } }), {
    state: "blocked",
  });
  assert.equal(s.calls.length, 0);
});
