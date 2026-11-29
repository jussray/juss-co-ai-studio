import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { draftRequest } from "../drafts.mjs";
import { draftDigest, createDraftStore, DRAFT_SCHEMA } from "../draft-execution.mjs";
import { importEditorialGrant } from "../grant.mjs";
import { executeResendDraft } from "../resend-draft.mjs";

const fcr = resolve(process.env.FCR_REFERENCE_DIR);
const { issueEditorialDraftGrant } = await import(pathToFileURL(resolve(fcr, "issuer.mjs")));
const { createEditorialDecisionStore } = await import(
  pathToFileURL(resolve(fcr, "decision-store.mjs"))
);

const now = 1000;
const edition = { title: "Synthetic editorial edition", html: "<p>Test only.</p>" };
const config = {
  segmentId: "00000000-0000-4000-8000-000000000001",
  from: "editorial@jussco.company",
};
const providerId = "00000000-0000-4000-8000-000000000002";

function supabaseFixture(db) {
  return {
    from(table) {
      assert.equal(table, "founder_editorial_draft_decisions");
      const filters = [];
      const values = [];
      let patch;
      const query = {
        update(value) {
          patch = value;
          return query;
        },
        eq(name, value) {
          filters.push(name + "=?");
          values.push(value);
          return query;
        },
        gt(name, value) {
          filters.push(name + ">?");
          values.push(value);
          return query;
        },
        select() {
          return query;
        },
        async maybeSingle() {
          const sets = Object.keys(patch).map((name) => name + "=?");
          const statement =
            "UPDATE " +
            table +
            " SET " +
            sets.join(",") +
            " WHERE " +
            filters.join(" AND ") +
            " RETURNING *";
          const data = db.prepare(statement).get(...Object.values(patch), ...values);
          return { data: data ?? null, error: null };
        },
      };
      return query;
    },
  };
}

async function fixture(t) {
  const founder = new DatabaseSync(":memory:");
  const audience = new DatabaseSync(":memory:");
  t.after(() => {
    founder.close();
    audience.close();
  });
  founder.exec(
    "CREATE TABLE founder_editorial_draft_decisions (" +
      "id TEXT PRIMARY KEY, founder_user_id TEXT, action TEXT, provider TEXT, " +
      "digest TEXT, state TEXT, expires_at INTEGER, consumed_at INTEGER)",
  );
  audience.exec(DRAFT_SCHEMA);
  const digest = await draftDigest("resend", edition, config);
  founder
    .prepare("INSERT INTO founder_editorial_draft_decisions VALUES (?,?,?,?,?,?,?,NULL)")
    .run(
      "decision-1",
      "synthetic-founder",
      "editorial-draft-create",
      "resend",
      digest,
      "approved",
      now + 10000,
    );
  const keys = await crypto.subtle.generateKey("Ed25519", false, ["sign", "verify"]);
  const decisionStore = createEditorialDecisionStore(supabaseFixture(founder));
  const db = {
    prepare: (sql) => ({
      bind: (...args) => ({
        all: async () => ({ success: true, results: audience.prepare(sql).all(...args) }),
      }),
    }),
  };
  const calls = [];
  const draft = draftRequest("resend", edition, config).body;
  const http = async (url, options) => {
    calls.push({ url, method: options.method });
    if (options.method === "POST") {
      assert.equal(url, "https://api.resend.com/broadcasts");
      assert.deepEqual(JSON.parse(options.body), draft);
      assert.equal(draft.send, false);
      return Response.json({ id: providerId });
    }
    assert.equal(url, "https://api.resend.com/broadcasts/" + providerId);
    assert.equal(options.method, "GET");
    return Response.json({
      ...draft,
      id: providerId,
      object: "broadcast",
      status: "draft",
      sent_at: null,
      scheduled_at: null,
    });
  };
  const issue = (founderUserId = "synthetic-founder") =>
    issueEditorialDraftGrant({
      founderUserId,
      decisionId: "decision-1",
      claimDecision: decisionStore.claimDecision,
      key: keys.privateKey,
      now,
    });
  const ingest = (envelope) => importEditorialGrant({ envelope, key: keys.publicKey, db, now });
  const execute = (overrides = {}) =>
    executeResendDraft({
      approvalId: "decision-1",
      edition,
      config,
      store: createDraftStore(db),
      apiKey: "synthetic-only",
      now,
      http,
      ...overrides,
    });
  return { founder, audience, calls, issue, ingest, execute };
}

test("FCR decision to signed grant to one verified Resend draft", async (t) => {
  const f = await fixture(t);
  assert.equal((await f.issue("different-founder")).state, "blocked");
  assert.equal((await f.execute()).state, "blocked");
  assert.equal(f.calls.length, 0);
  const issued = await Promise.all([f.issue(), f.issue()]);
  assert.deepEqual(issued.map((r) => r.state).sort(), ["blocked", "issued"]);
  const { envelope } = issued.find((r) => r.state === "issued");
  assert.equal(await f.ingest(envelope), "imported");
  assert.equal(await f.ingest(envelope), "exists");
  assert.equal((await f.execute({ edition: { ...edition, title: "Modified" } })).state, "blocked");
  assert.equal((await f.execute({ now: now + 10000 })).state, "blocked");
  assert.equal(f.calls.length, 0);
  const results = await Promise.all([f.execute(), f.execute()]);
  assert.deepEqual(results.map((r) => r.state).sort(), ["blocked", "draft"]);
  assert.equal(f.calls.length, 2);
  assert.equal(
    f.founder.prepare("SELECT state FROM founder_editorial_draft_decisions").get().state,
    "consumed",
  );
  assert.equal(
    f.audience.prepare("SELECT state FROM editorial_draft_approval").get().state,
    "draft",
  );
  assert.equal(await f.ingest(envelope), "exists");
  assert.equal((await f.execute()).state, "blocked");
  assert.equal(f.calls.length, 2);
});

test("lost provider acknowledgement stops the cross-engine flow without retry", async (t) => {
  const f = await fixture(t);
  const issued = await f.issue();
  assert.equal(issued.state, "issued");
  assert.equal(await f.ingest(issued.envelope), "imported");
  let attempts = 0;
  const result = await f.execute({
    http: async () => {
      attempts++;
      throw Error("synthetic lost acknowledgement");
    },
  });
  assert.equal(result.state, "needs_review");
  assert.equal(
    f.audience.prepare("SELECT state FROM editorial_draft_approval").get().state,
    "needs_review",
  );
  assert.equal((await f.execute()).state, "blocked");
  assert.equal(attempts, 1);
  assert.equal(f.calls.length, 0);
});
