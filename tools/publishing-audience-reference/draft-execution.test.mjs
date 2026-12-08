import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  createDraftStore,
  draftDigest,
  executeApprovedDraft,
  DRAFT_SCHEMA,
} from "./draft-execution.mjs";

const edition = { title: "The Edit", html: "<p>Synthetic edition.</p>" };
const config = {
  segmentId: "00000000-0000-4000-8000-000000000000",
  from: "editorial@jussco.company",
};
const now = 1000;

async function setup(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec(DRAFT_SCHEMA);
  const db = {
    prepare: (q) => ({
      bind: (...args) => ({
        all: async () => ({ success: true, results: sql.prepare(q).all(...args) }),
      }),
    }),
  };
  const store = createDraftStore(db);
  const digest = await draftDigest("resend", edition, config);
  sql
    .prepare(
      "INSERT INTO editorial_draft_approval(id,digest,provider,expires_at,state) VALUES (?,?,?,?,?)",
    )
    .run("approval-1", digest, "resend", now + 100, "approved");
  const input = { approvalId: "approval-1", provider: "resend", edition, config, store, now };
  const calls = [];
  const create = async (request) => {
    calls.push(request);
    return { id: "synthetic-draft", state: "draft" };
  };
  return { sql, input, calls, create };
}

test("one exact approval permits only one draft execution", async (t) => {
  const s = await setup(t);
  const results = await Promise.all([
    executeApprovedDraft({ ...s.input, create: s.create }),
    executeApprovedDraft({ ...s.input, create: s.create }),
  ]);
  assert.deepEqual(results.map((r) => r.state).sort(), ["blocked", "draft"]);
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].body.send, false);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_draft_approval").get().state, "draft");
});

test("changed content, segment or expired approval never calls provider", async (t) => {
  const s = await setup(t);
  for (const change of [
    { edition: { ...edition, title: "Changed" } },
    { config: { ...config, segmentId: "00000000-0000-4000-8000-000000000001" } },
    { now: now + 100 },
  ]) {
    const r = await executeApprovedDraft({ ...s.input, ...change, create: s.create });
    assert.equal(r.state, "blocked");
  }
  assert.equal(s.calls.length, 0);
});

test("ambiguous provider outcome is held and never automatically retried", async (t) => {
  const s = await setup(t);
  const r = await executeApprovedDraft({
    ...s.input,
    create: async () => {
      throw Error("lost acknowledgement");
    },
  });
  assert.equal(r.state, "needs_review");
  assert.equal(
    s.sql.prepare("SELECT state FROM editorial_draft_approval").get().state,
    "needs_review",
  );
  assert.equal((await executeApprovedDraft({ ...s.input, create: s.create })).state, "blocked");
  assert.equal(s.calls.length, 0);
});

test("receipt must prove a draft, not a sent campaign", async (t) => {
  const s = await setup(t);
  const r = await executeApprovedDraft({
    ...s.input,
    create: async () => ({ id: "unexpected", state: "sent" }),
  });
  assert.equal(r.state, "needs_review");
});

test("provider identity is durable before a subsequent readback or content write", async (t) => {
  const s = await setup(t);
  const result = await executeApprovedDraft({
    ...s.input,
    create: async (_request, rememberProviderId) => {
      await rememberProviderId("accepted-draft");
      assert.deepEqual(
        { ...s.sql.prepare("SELECT state,provider_id FROM editorial_draft_approval").get() },
        { state: "creating", provider_id: "accepted-draft" },
      );
      throw Error("readback unavailable");
    },
  });
  assert.equal(result.state, "needs_review");
  assert.deepEqual(
    { ...s.sql.prepare("SELECT state,provider_id FROM editorial_draft_approval").get() },
    { state: "needs_review", provider_id: "accepted-draft" },
  );
  assert.equal((await executeApprovedDraft({ ...s.input, create: s.create })).state, "blocked");
});

test("a different provider identity cannot replace the retained one", async (t) => {
  const s = await setup(t);
  const result = await executeApprovedDraft({
    ...s.input,
    create: async (_request, rememberProviderId) => {
      await rememberProviderId("accepted-draft");
      return { state: "draft", id: "different-draft" };
    },
  });
  assert.equal(result.state, "needs_review");
  assert.equal(
    s.sql.prepare("SELECT provider_id FROM editorial_draft_approval").get().provider_id,
    "accepted-draft",
  );
});
