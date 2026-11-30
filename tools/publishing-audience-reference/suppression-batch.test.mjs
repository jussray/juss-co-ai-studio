import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { PRIVATE_SCHEMA } from "./private-runtime.mjs";
import { SUPPRESSION_SCHEMA } from "./suppression.mjs";
import { createSubscriberPrivacy } from "./privacy.mjs";
import { runSuppressionBatch } from "./suppression-batch.mjs";

async function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec(PRIVATE_SCHEMA);
  sql.exec(SUPPRESSION_SCHEMA);
  const privacy = createSubscriberPrivacy({
    identityKey: "11".repeat(32),
    encryptionKey: "22".repeat(32),
  });
  const contacts = new Map();
  for (let i = 1; i <= 4; i++) {
    const email = "synthetic" + i + "@example.test";
    const sealed = await privacy.seal(email);
    const hash = String(i).repeat(64);
    const member = String(i).repeat(32);
    sql
      .prepare(
        "INSERT INTO editorial_v2_subscriber(subscriber_id,email_ciphertext,state,confirm_hash,consent_version,source,created_at,expires_at) VALUES (?,?,'pending',?,'v1','synthetic',1,2)",
      )
      .run(sealed.id, sealed.ciphertext, hash);
    sql
      .prepare(
        "UPDATE editorial_v2_subscriber SET state='unsubscribed',unsubscribed_at=3 WHERE subscriber_id=?",
      )
      .run(sealed.id);
    sql
      .prepare("INSERT INTO editorial_v2_provider_contact VALUES (?,'mailchimp',?,?)")
      .run(sealed.id, i === 4 ? "other" : "editorial", member);
    contacts.set(member, {
      id: member,
      list_id: "editorial",
      email_address: email,
      status: "subscribed",
    });
  }
  const DB = {
    prepare: (q) => ({
      bind: (...args) => ({
        all: async () => ({ success: true, results: sql.prepare(q).all(...args) }),
      }),
    }),
  };
  const calls = [];
  const http = async (url, options) => {
    calls.push({ url, method: options.method });
    const row = contacts.get(url.split("/").at(-1));
    assert.ok(row);
    if (options.method === "PATCH") row.status = "unsubscribed";
    return Response.json(row);
  };
  const env = {
    DB,
    SUPPRESSION_LIVE: "true",
    EDITORIAL_MAILCHIMP_LIST_ID: "editorial",
    EDITORIAL_MAILCHIMP_SERVER: "us21",
    MAILCHIMP_API_KEY: "synthetic",
  };
  return { sql, calls, input: { env, privacy, http } };
}

test("disabled suppression does not touch the database or provider", async () => {
  const env = {
    SUPPRESSION_LIVE: "false",
    DB: {
      prepare: () => {
        throw Error("unexpected database access");
      },
    },
  };
  const result = await runSuppressionBatch({ env });
  assert.equal(result.state, "disabled");
  assert.equal(result.synced, 0);
});

test("bounded batch processes only the canonical mapped scope and preserves other jobs", async (t) => {
  const f = await fixture(t);
  const first = await runSuppressionBatch(f.input);
  assert.equal(first.synced, 2);
  assert.equal(first.unconfigured, 2);
  assert.equal(f.calls.filter((c) => c.method === "PATCH").length, 2);
  const second = await runSuppressionBatch(f.input);
  assert.equal(second.synced, 1);
  const third = await runSuppressionBatch(f.input);
  assert.equal(third.synced, 0);
  assert.equal(f.calls.filter((c) => c.method === "PATCH").length, 3);
  const row = f.sql
    .prepare(
      "SELECT state FROM editorial_v2_suppression_outbox WHERE provider='mailchimp' AND confirm_hash=?",
    )
    .get("4".repeat(64));
  assert.equal(row.state, "pending");
  assert.ok(f.calls.every((c) => c.url.includes("/lists/editorial/members/")));
});

test("missing verified privacy blocks suppression without decrypting or calling a provider", async (t) => {
  const f = await fixture(t);
  const result = await runSuppressionBatch({ ...f.input, privacy: null });
  assert.equal(result.state, "blocked");
  assert.equal(f.calls.length, 0);
});
