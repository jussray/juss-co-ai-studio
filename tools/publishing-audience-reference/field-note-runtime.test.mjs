import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createFieldNoteResendRuntime } from "./field-note-runtime.mjs";
import { issueEditorialDraftGrant } from "./test-fixtures/field-note-issuer.mjs";
import { DRAFT_SCHEMA, draftDigest } from "./draft-execution.mjs";
import { draftRequest } from "./drafts.mjs";
import { prepareFieldNote } from "./field-note.mjs";
const now = Date.parse("2026-12-01T01:00:00Z");
const note = {
  title: "Synthetic field note",
  text: "Reviewed synthetic text",
  source: { repo: "juss-co-ai-studio", sha: "a".repeat(40), observedAt: "2026-12-01T00:00:00Z" },
};
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const config = {
  segmentId: uuid(1),
  topicId: uuid(2),
  templateId: uuid(3),
  from: "editorial@jussco.company",
};
const copyId = uuid(4),
  token = "f".repeat(64),
  path = "/api/field-note/sync";
async function setup(t, { alterReadback = false, alterTemplate = false, envPatch = {} } = {}) {
  const keys = await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"]);
  const raw = Buffer.from(await crypto.subtle.exportKey("raw", keys.publicKey)).toString(
    "base64url",
  );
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
  const edition = prepareFieldNote(note, { allowedRepos: [note.source.repo], now }).edition;
  const digest = await draftDigest("resend", edition, config);
  const request = draftRequest("resend", edition, config);
  let consumed = false;
  const grant = await issueEditorialDraftGrant({
    founderUserId: "synthetic-founder",
    decisionId: "decision-1",
    now,
    key: keys.privateKey,
    claimDecision: async ({ founderUserId, decisionId, action }) => {
      if (consumed) return null;
      consumed = true;
      return {
        id: decisionId,
        founderUserId,
        action,
        state: "consumed",
        consumedAt: now,
        provider: "resend",
        digest,
        expiresAt: now + 1000,
      };
    },
  });
  assert.equal(grant.state, "issued");
  const env = {
    FIELD_NOTE_SYNC_ENABLED: "true",
    FIELD_NOTE_SYNC_TOKEN: token,
    FIELD_NOTE_ALLOWED_REPOS: note.source.repo,
    FCR_EDITORIAL_PUBLIC_KEY: raw,
    EDITORIAL_RESEND_TOPIC_ID: config.topicId,
    EDITORIAL_RESEND_TEMPLATE_ID: config.templateId,
    EDITORIAL_RESEND_SEGMENT_ID: config.segmentId,
    EDITORIAL_RESEND_FROM: config.from,
    RESEND_API_KEY: "synthetic-only",
    DB: db,
    ...envPatch,
  };
  const template = {
    object: "broadcast",
    id: config.templateId,
    topic_id: config.topicId,
    segment_id: config.segmentId,
    from: request.body.from,
    status: "draft",
    sent_at: null,
    scheduled_at: null,
    reply_to: null,
    preview_text: null,
    subject: "The Edit draft template",
    html: "<p>The Edit draft template.</p>",
  };
  let copy;
  const calls = [];
  const http = async (url, opt) => {
    const u = new URL(url);
    calls.push([opt.method, u.hostname, u.pathname]);
    if (u.hostname === "api.github.com") {
      assert.equal(opt.method, "GET");
      assert.equal(new Headers(opt.headers).has("authorization"), false);
      return Response.json(
        u.pathname.includes("/commits/")
          ? { sha: note.source.sha }
          : { full_name: "jussray/" + note.source.repo, private: false, visibility: "public" },
      );
    }
    assert.equal(u.hostname, "api.resend.com");
    if (u.pathname.endsWith("/" + config.templateId) && opt.method === "GET")
      return Response.json({ ...template, ...(alterTemplate ? { topic_id: uuid(99) } : {}) });
    if (u.pathname.endsWith("/" + config.templateId + "/duplicate") && opt.method === "POST") {
      copy = { ...template, id: copyId };
      return Response.json({ id: copyId });
    }
    if (u.pathname.endsWith("/" + copyId) && opt.method === "PATCH") {
      const update = JSON.parse(opt.body);
      assert.deepEqual(Object.keys(update).sort(), ["html", "subject"]);
      copy = { ...copy, ...update };
      if (alterReadback) copy.status = "sent";
      return Response.json({ id: copyId });
    }
    if (u.pathname.endsWith("/" + copyId) && opt.method === "GET") return Response.json(copy);
    throw Error("unexpected call");
  };
  const handle = await createFieldNoteResendRuntime(env, { http, clock: () => now });
  const req = (host = "notes.jussco.company", body = {}) =>
    new Request("https://" + host + path, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ note, approvalId: "decision-1", grant: grant.envelope, ...body }),
    });
  return { handle, req, calls, sql, request, getCopy: () => copy };
}
test("upstream FCR issuer to signed sync to topic-bound provider readback, exactly once", async (t) => {
  const s = await setup(t);
  const results = await Promise.all([s.handle(s.req()), s.handle(s.req())]);
  assert.deepEqual(results.map((x) => x.status).sort(), [201, 409]);
  assert.equal(s.calls.filter((x) => x[0] === "POST").length, 1);
  assert.equal(s.getCopy().html, s.request.body.html);
  assert.equal(s.getCopy().status, "draft");
  assert.equal(s.sql.prepare("SELECT state FROM editorial_draft_approval").get().state, "draft");
});
test("wrong host denied before any upstream calls", async (t) => {
  const s = await setup(t);
  assert.equal((await s.handle(s.req("www.jussco.company"))).status, 404);
  assert.equal(s.calls.length, 0);
});
test("disabled release gate fails closed", async (t) => {
  const s = await setup(t, { envPatch: { FIELD_NOTE_SYNC_ENABLED: "false" } });
  assert.equal((await s.handle(s.req())).status, 503);
  assert.equal(s.calls.length, 0);
});
test("missing or invalid provider configuration fails closed", async (t) => {
  const s = await setup(t, { envPatch: { EDITORIAL_RESEND_TEMPLATE_ID: "" } });
  assert.equal((await s.handle(s.req())).status, 503);
  assert.equal(s.calls.length, 0);
});
test("mismatched template never duplicates", async (t) => {
  const s = await setup(t, { alterTemplate: true });
  assert.equal((await s.handle(s.req())).status, 502);
  assert.equal(s.calls.filter((x) => x[0] === "POST").length, 0);
  assert.equal(
    s.sql.prepare("SELECT state FROM editorial_draft_approval").get().state,
    "needs_review",
  );
});
test("bad final readback held without repeating provider action", async (t) => {
  const s = await setup(t, { alterReadback: true });
  assert.equal((await s.handle(s.req())).status, 502);
  assert.equal((await s.handle(s.req())).status, 409);
  assert.equal(s.calls.filter((x) => x[0] === "POST").length, 1);
  assert.equal(
    s.sql.prepare("SELECT state FROM editorial_draft_approval").get().state,
    "needs_review",
  );
});
test("invalid public key fails closed", async (t) => {
  const s = await setup(t, { envPatch: { FCR_EDITORIAL_PUBLIC_KEY: "invalid" } });
  assert.equal((await s.handle(s.req())).status, 503);
  assert.equal(s.calls.length, 0);
});
