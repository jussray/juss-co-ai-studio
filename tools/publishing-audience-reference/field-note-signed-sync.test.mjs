import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createFieldNoteSignedSync } from "./field-note-sync.mjs";
import { prepareFieldNote } from "./field-note.mjs";
import { draftDigest, DRAFT_SCHEMA } from "./draft-execution.mjs";
const now = Date.parse("2026-12-01T01:00:00Z");
const note = {
  title: "Field note",
  text: "Synthetic reviewed content",
  source: { repo: "juss-co-ai-studio", sha: "a".repeat(40), observedAt: "2026-12-01T00:00:00Z" },
};
const allowedRepos = [note.source.repo];
const config = { publicationId: "pub_00000000-0000-4000-8000-000000000000" };
const token = "f".repeat(64);
async function setup(t, overrides = {}) {
  const keys = await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"]);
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
  const digest = await draftDigest(
    "beehiiv",
    prepareFieldNote(note, { allowedRepos, now }).edition,
    config,
  );
  const fields = {
    version: 1,
    issuer: "fcr",
    audience: "jussco-editorial",
    action: "editorial-draft-create",
    id: "approval-1",
    provider: "beehiiv",
    digest,
    issuedAt: now - 100,
    expiresAt: now + 1000,
  };
  async function grant(patch = {}, key = keys.privateKey) {
    const payload = Buffer.from(JSON.stringify({ ...fields, ...patch })).toString("base64url");
    const sig = await crypto.subtle.sign("Ed25519", key, new TextEncoder().encode(payload));
    return { payload, signature: Buffer.from(sig).toString("base64url") };
  }
  const calls = [];
  const handle = createFieldNoteSignedSync({
    syncToken: token,
    allowedRepos,
    provider: "beehiiv",
    config,
    db,
    grantKey: keys.publicKey,
    clock: () => now,
    verifyPublicSource: async () => true,
    create: async (r) => {
      calls.push(r);
      return { state: "draft", id: "synthetic-draft" };
    },
    ...overrides,
  });
  const req = (grant, body = {}) =>
    new Request("https://notes.jussco.company/api/field-note/sync", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ note, approvalId: "approval-1", grant, ...body }),
    });
  return { grant, req, handle, sql, calls };
}
test("signed exact FCR grant imports and creates at most one draft", async (t) => {
  const s = await setup(t);
  const g = await s.grant();
  const r = await Promise.all([s.handle(s.req(g)), s.handle(s.req(g))]);
  assert.deepEqual(r.map((x) => x.status).sort(), [201, 409]);
  assert.equal(s.calls.length, 1);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_draft_approval").get().state, "draft");
});
test("forged signature rejected before approval row exists", async (t) => {
  const s = await setup(t);
  const g = await s.grant();
  g.signature = "A".repeat(86);
  assert.equal((await s.handle(s.req(g))).status, 403);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM editorial_draft_approval").get().n, 0);
  assert.equal(s.calls.length, 0);
});
test("valid signatures for other content, provider, id, action or expired grant cannot authorize this note", async (t) => {
  const s = await setup(t);
  for (const patch of [
    { digest: "b".repeat(64) },
    { id: "other" },
    { provider: "resend" },
    { action: "editorial-send" },
    { expiresAt: now },
  ])
    assert.equal((await s.handle(s.req(await s.grant(patch)))).status, 403);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM editorial_draft_approval").get().n, 0);
  assert.equal(s.calls.length, 0);
});
test("missing FCR verification key fails closed", async (t) => {
  const s = await setup(t, { grantKey: undefined });
  assert.equal((await s.handle(s.req(await s.grant()))).status, 503);
  assert.equal(s.calls.length, 0);
});
test("missing signed grant cannot use even an existing approved row", async (t) => {
  const s = await setup(t);
  const g = await s.grant();
  assert.equal((await s.handle(s.req(g))).status, 201);
  assert.equal((await s.handle(s.req(undefined))).status, 400);
  assert.equal(s.calls.length, 1);
});
test("approval expires during source verification and no draft is created", async (t) => {
  let current = now;
  const s = await setup(t, {
    clock: () => current,
    verifyPublicSource: async () => {
      current = now + 1000;
      return true;
    },
  });
  assert.equal((await s.handle(s.req(await s.grant()))).status, 403);
  assert.equal(s.calls.length, 0);
});
