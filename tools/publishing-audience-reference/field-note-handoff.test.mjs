import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { prepareFieldNote } from "./field-note.mjs";
import { createDraftStore, draftDigest, DRAFT_SCHEMA } from "./draft-execution.mjs";
import { executeFieldNote } from "./field-note-handoff.mjs";
const now = Date.parse("2026-12-01T01:00:00Z");
const allowedRepos = ["juss-co-ai-studio"];
const note = {
  title: "A field note",
  text: "Reviewed synthetic public text",
  source: { repo: allowedRepos[0], sha: "a".repeat(40), observedAt: "2026-12-01T00:00:00Z" },
};
const config = { publicationId: "pub_00000000-0000-4000-8000-000000000000" };
async function setup(t, approved = true) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(DRAFT_SCHEMA);
  const store = createDraftStore({
    prepare: (q) => ({
      bind: (...a) => ({ all: async () => ({ success: true, results: db.prepare(q).all(...a) }) }),
    }),
  });
  if (approved)
    db.prepare(
      "INSERT INTO editorial_draft_approval(id,digest,provider,expires_at,state) VALUES (?,?,?,?,?)",
    ).run(
      "test-approval",
      await draftDigest("beehiiv", prepareFieldNote(note, { allowedRepos, now }).edition, config),
      "beehiiv",
      now + 1000,
      "approved",
    );
  const calls = [];
  const input = {
    note,
    allowedRepos,
    now,
    approvalId: "test-approval",
    provider: "beehiiv",
    config,
    store,
    create: async (r) => {
      calls.push(r);
      return { id: "synthetic-draft", state: "draft" };
    },
  };
  return { input, calls, db };
}
test("approved field note creates exactly one draft across concurrent replays", async (t) => {
  const s = await setup(t);
  const r = await Promise.all([executeFieldNote(s.input), executeFieldNote(s.input)]);
  assert.deepEqual(r.map((x) => x.state).sort(), ["blocked", "draft"]);
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].body.status, "draft");
  assert.equal(s.db.prepare("SELECT state FROM editorial_draft_approval").get().state, "draft");
});
test("no approval means no provider operation", async (t) => {
  const s = await setup(t, false);
  assert.equal((await executeFieldNote(s.input)).state, "blocked");
  assert.equal(s.calls.length, 0);
});
test("changed content or publication target invalidates approval", async (t) => {
  const s = await setup(t);
  for (const patch of [
    { note: { ...note, text: "changed" } },
    { config: { publicationId: "pub_00000000-0000-4000-8000-000000000001" } },
    { now: now + 1000 },
  ])
    assert.equal((await executeFieldNote({ ...s.input, ...patch })).state, "blocked");
  assert.equal(s.calls.length, 0);
});
test("invalid or stale evidence never consumes the approval", async (t) => {
  const s = await setup(t);
  assert.equal(
    (
      await executeFieldNote({
        ...s.input,
        note: { ...note, source: { ...note.source, observedAt: "2026-11-29T00:00:00Z" } },
      })
    ).state,
    "blocked",
  );
  assert.equal(s.calls.length, 0);
  assert.equal(s.db.prepare("SELECT state FROM editorial_draft_approval").get().state, "approved");
});
test("lost provider acknowledgement is held for review and cannot replay", async (t) => {
  const s = await setup(t);
  const r = await executeFieldNote({
    ...s.input,
    create: async () => {
      throw Error("lost acknowledgement");
    },
  });
  assert.equal(r.state, "needs_review");
  assert.equal((await executeFieldNote(s.input)).state, "blocked");
  assert.equal(s.calls.length, 0);
});
test("provider result claiming sent is not accepted as draft", async (t) => {
  const s = await setup(t);
  assert.equal(
    (
      await executeFieldNote({
        ...s.input,
        create: async () => ({ id: "bad-receipt", state: "sent" }),
      })
    ).state,
    "needs_review",
  );
});
