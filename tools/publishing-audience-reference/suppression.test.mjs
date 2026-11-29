import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { PRIVATE_SCHEMA } from "./private-runtime.mjs";
import { createSubscriberPrivacy } from "./privacy.mjs";
import { processSuppression, SUPPRESSION_SCHEMA } from "./suppression.mjs";

const confirmHash = "a".repeat(64);
const email = "synthetic@example.test";
async function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec(PRIVATE_SCHEMA);
  sql.exec(SUPPRESSION_SCHEMA);
  const privacy = createSubscriberPrivacy({
    identityKey: "11".repeat(32),
    encryptionKey: "22".repeat(32),
  });
  const record = await privacy.seal(email);
  sql
    .prepare(
      "INSERT INTO editorial_v2_subscriber(subscriber_id,email_ciphertext,state,confirm_hash,consent_version,source,created_at,expires_at) VALUES (?,?,'pending',?,'v1','synthetic',1,2)",
    )
    .run(record.id, record.ciphertext, confirmHash);
  sql.exec("UPDATE editorial_v2_subscriber SET state='unsubscribed',unsubscribed_at=3");
  sql
    .prepare("INSERT INTO editorial_v2_provider_contact VALUES (?,'mailchimp','scope1','contact1')")
    .run(record.id);
  const db = {
    prepare: (q) => ({
      bind: (...args) => ({
        all: async () => ({ success: true, results: sql.prepare(q).all(...args) }),
      }),
    }),
  };
  const calls = [];
  const adapter = {
    async suppressExisting(target) {
      calls.push(target);
      return { state: "suppressed", scopeId: target.scopeId, contactId: target.contactId };
    },
  };
  const input = { db, privacy, confirmHash, provider: "mailchimp", scopeId: "scope1", adapter };
  const state = () =>
    sql
      .prepare("SELECT state FROM editorial_v2_suppression_outbox WHERE provider='mailchimp'")
      .get().state;
  return { sql, input, calls, state };
}

test("one suppression claim uses the existing mapping and verified readback", async (t) => {
  const f = await fixture(t);
  const result = await Promise.all([processSuppression(f.input), processSuppression(f.input)]);
  assert.deepEqual(result.map((r) => r.state).sort(), ["blocked", "synced"]);
  assert.deepEqual(f.calls, [{ scopeId: "scope1", contactId: "contact1", email }]);
  assert.equal(f.state(), "synced");
  assert.equal((await processSuppression(f.input)).state, "blocked");
});

test("unmapped or different-scope contacts never reach a provider", async (t) => {
  const f = await fixture(t);
  assert.equal((await processSuppression({ ...f.input, provider: "resend" })).state, "blocked");
  assert.equal((await processSuppression({ ...f.input, scopeId: "other" })).state, "blocked");
  assert.equal(f.calls.length, 0);
  assert.equal(f.state(), "pending");
});

test("ambiguous or mismatched provider receipts remain held without retry", async (t) => {
  const f = await fixture(t);
  let attempts = 0;
  const adapter = {
    async suppressExisting() {
      attempts++;
      return { state: "suppressed", scopeId: "other", contactId: "contact1" };
    },
  };
  assert.equal((await processSuppression({ ...f.input, adapter })).state, "needs_review");
  assert.equal(f.state(), "needs_review");
  assert.equal((await processSuppression({ ...f.input, adapter })).state, "blocked");
  assert.equal(attempts, 1);
});

test("corrupted encrypted storage never releases an address", async (t) => {
  const f = await fixture(t);
  f.sql.exec("UPDATE editorial_v2_subscriber SET email_ciphertext='v2:broken'");
  assert.equal((await processSuppression(f.input)).state, "needs_review");
  assert.equal(f.calls.length, 0);
  assert.equal(f.state(), "needs_review");
});

test("one editorial provider has only one canonical mapped scope per subscriber", async (t) => {
  const f = await fixture(t);
  const row = f.sql.prepare("SELECT subscriber_id FROM editorial_v2_subscriber").get();
  assert.throws(() =>
    f.sql
      .prepare(
        "INSERT INTO editorial_v2_provider_contact VALUES (?,'mailchimp','scope2','contact2')",
      )
      .run(row.subscriber_id),
  );
  assert.equal(f.state(), "pending");
  assert.equal(f.calls.length, 0);
});
