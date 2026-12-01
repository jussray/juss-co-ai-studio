import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { prepareFieldNote } from "./field-note.mjs";
import { createDraftStore, draftDigest, DRAFT_SCHEMA } from "./draft-execution.mjs";
import { createFieldNoteSync, verifyGitHubPublicSource } from "./field-note-sync.mjs";
const now = Date.parse("2026-12-01T01:00:00Z");
const token = "f".repeat(64); // Synthetic fixture, never a production credential.
const note = {
  title: "Field note",
  text: "Synthetic reviewed text",
  source: { repo: "juss-co-ai-studio", sha: "a".repeat(40), observedAt: "2026-12-01T00:00:00Z" },
};
const allowedRepos = [note.source.repo];
const config = { publicationId: "pub_00000000-0000-4000-8000-000000000000" };
function request(body = { note, approvalId: "approval-1" }, key = token, options = {}) {
  return new Request("https://notes.jussco.company/api/field-note/sync", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    ...options,
  });
}
async function setup(t, overrides = {}) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(DRAFT_SCHEMA);
  const store = createDraftStore({
    prepare: (q) => ({
      bind: (...a) => ({ all: async () => ({ success: true, results: db.prepare(q).all(...a) }) }),
    }),
  });
  db.prepare(
    "INSERT INTO editorial_draft_approval(id,digest,provider,expires_at,state) VALUES (?,?,?,?,?)",
  ).run(
    "approval-1",
    await draftDigest("beehiiv", prepareFieldNote(note, { allowedRepos, now }).edition, config),
    "beehiiv",
    now + 1000,
    "approved",
  );
  const calls = [];
  const checked = [];
  const deps = {
    syncToken: token,
    allowedRepos,
    provider: "beehiiv",
    config,
    store,
    clock: () => now,
    verifyPublicSource: async (s) => {
      checked.push(s);
      return true;
    },
    create: async (r) => {
      calls.push(r);
      return { state: "draft", id: "fixture-draft" };
    },
    ...overrides,
  };
  return { handle: createFieldNoteSync(deps), calls, checked, db };
}
test("valid sync consumes one exact approval and concurrent replay cannot create another draft", async (t) => {
  const s = await setup(t);
  const responses = await Promise.all([s.handle(request()), s.handle(request())]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].body.status, "draft");
  assert.equal(s.db.prepare("SELECT state FROM editorial_draft_approval").get().state, "draft");
});
test("wrong credential fails before evidence or provider calls", async (t) => {
  const s = await setup(t);
  const r = await s.handle(request(undefined, "e".repeat(64)));
  assert.equal(r.status, 401);
  assert.equal(s.checked.length, 0);
  assert.equal(s.calls.length, 0);
  assert.equal(r.headers.get("cache-control"), "no-store");
});
test("missing configured credential fails closed", async (t) => {
  const s = await setup(t, { syncToken: undefined });
  assert.equal((await s.handle(request())).status, 503);
  assert.equal(s.calls.length, 0);
});
test("unverified public source never consumes approval", async (t) => {
  const s = await setup(t, { verifyPublicSource: async () => false });
  assert.equal((await s.handle(request())).status, 422);
  assert.equal(s.db.prepare("SELECT state FROM editorial_draft_approval").get().state, "approved");
  assert.equal(s.calls.length, 0);
});
test("request cannot override server provider or publish flag", async (t) => {
  const s = await setup(t);
  for (const extra of [
    { provider: "resend" },
    { publish: true },
    { config: {} },
    { note: { ...note, publish: true } },
  ])
    assert.equal(
      (await s.handle(request({ note, approvalId: "approval-1", ...extra }))).status,
      400,
    );
  assert.equal(s.calls.length, 0);
});
test("bad method, content type and oversized request rejected", async (t) => {
  const s = await setup(t);
  assert.equal(
    (await s.handle(new Request("https://notes.jussco.company/api/field-note/sync"))).status,
    405,
  );
  assert.equal(
    (
      await s.handle(
        request(undefined, token, {
          headers: { authorization: `Bearer ${token}`, "content-type": "text/plain" },
        }),
      )
    ).status,
    415,
  );
  assert.equal(
    (
      await s.handle(
        request({ note: { ...note, text: "x".repeat(66000) }, approvalId: "approval-1" }),
      )
    ).status,
    413,
  );
  assert.equal(s.calls.length, 0);
});
test("unknown approval or altered content is blocked", async (t) => {
  const s = await setup(t);
  assert.equal((await s.handle(request({ note, approvalId: "missing" }))).status, 409);
  assert.equal(
    (await s.handle(request({ note: { ...note, text: "changed" }, approvalId: "approval-1" })))
      .status,
    409,
  );
  assert.equal(s.calls.length, 0);
});
test("provider ambiguity returns review state without credentials or raw error", async (t) => {
  const s = await setup(t, {
    create: async () => {
      throw Error("sensitive fixture error");
    },
  });
  const r = await s.handle(request());
  assert.equal(r.status, 502);
  assert.deepEqual(await r.json(), { state: "needs_review" });
  assert.equal((await s.handle(request())).status, 409);
});
test("public GitHub verifier re-reads allowlisted repository and exact commit, without authorization", async () => {
  const urls = [];
  const http = async (u, opts) => {
    urls.push(u);
    assert.equal(opts.redirect, "error");
    assert.equal(new Headers(opts.headers).has("authorization"), false);
    return Response.json(
      urls.length === 1
        ? { full_name: "jussray/juss-co-ai-studio", private: false, visibility: "public" }
        : { sha: note.source.sha },
    );
  };
  assert.equal(await verifyGitHubPublicSource(note.source, { allowedRepos, http }), true);
  assert.equal(urls.length, 2);
  assert.equal(
    urls[1],
    `https://api.github.com/repos/jussray/juss-co-ai-studio/commits/${note.source.sha}`,
  );
});
test("GitHub private or mismatched source cannot verify", async () => {
  let calls = 0;
  assert.equal(
    await verifyGitHubPublicSource(note.source, {
      allowedRepos,
      http: async () => {
        calls++;
        return Response.json({
          full_name: "jussray/juss-co-ai-studio",
          private: true,
          visibility: "private",
        });
      },
    }),
    false,
  );
  assert.equal(calls, 1);
  assert.equal(
    await verifyGitHubPublicSource(
      { ...note.source, repo: "other" },
      {
        allowedRepos,
        http: async () => {
          throw Error("must not call");
        },
      },
    ),
    false,
  );
  assert.equal(
    await verifyGitHubPublicSource(note.source, {
      allowedRepos,
      http: async (u) =>
        Response.json(
          u.includes("/commits/")
            ? { sha: "b".repeat(40) }
            : { full_name: "jussray/juss-co-ai-studio", private: false, visibility: "public" },
        ),
    }),
    false,
  );
});

test("browser-origin request cannot use the server-to-server endpoint", async (t) => {
  const s = await setup(t);
  const r = await s.handle(
    request(undefined, token, {
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        origin: "https://notes.jussco.company",
      },
    }),
  );
  assert.equal(r.status, 403);
  assert.equal(s.calls.length, 0);
});
