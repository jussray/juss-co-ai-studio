import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { SCHEMA } from "./runtime.mjs";
import { PRIVATE_SCHEMA, createPrivateRuntime, STORAGE_SENTINEL } from "./private-runtime.mjs";
import { createSubscriberPrivacy } from "./privacy.mjs";
import { handleAudience } from "./capture.mjs";
const origin = "https://www.jussco.company";
const post = (path, body) =>
  new Request(origin + path, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
async function setup(t, live = "true", failFirst = false, overrides = {}) {
  const sql = new DatabaseSync(":memory:");
  sql.exec(SCHEMA);
  sql.exec(PRIVATE_SCHEMA);
  const keys = { identityKey: "11".repeat(32), encryptionKey: "22".repeat(32) };
  const sentinel = await createSubscriberPrivacy(keys).seal(STORAGE_SENTINEL);
  sql
    .prepare("INSERT INTO editorial_v2_storage_guard VALUES(1,?,?)")
    .run(sentinel.id, sentinel.ciphertext);
  t.after(() => sql.close());
  const DB = {
    prepare: (q) => ({
      bind: (...args) => ({
        all: async () => {
          const before = sql.prepare("SELECT total_changes() AS n").get().n;
          const results = sql.prepare(q).all(...args);
          return {
            success: true,
            results,
            meta: { changes: sql.prepare("SELECT total_changes() AS n").get().n - before },
          };
        },
        run: async () => {
          const before = sql.prepare("SELECT total_changes() AS n").get().n;
          sql.prepare(q).run(...args);
          return {
            success: true,
            meta: { changes: sql.prepare("SELECT total_changes() AS n").get().n - before },
          };
        },
      }),
    }),
  };
  const env = {
    DB,
    CAPTURE_LIVE: live,
    TURNSTILE_SITE_KEY: "0x4AAAAAA_exampleKey",
    TURNSTILE_SECRET: "synthetic",
    RESEND_API_KEY: "synthetic",
    CONFIRMATION_FROM: "editorial@jussco.company",
    PRIVATE_STORAGE_READY: "true",
    AUDIENCE_IDENTITY_KEY: keys.identityKey,
    AUDIENCE_ENCRYPTION_KEY: keys.encryptionKey,
    ...overrides,
  };
  const sent = [];
  const http = async (url, init) => {
    if (url.includes("siteverify"))
      return Response.json({
        success: true,
        hostname: "www.jussco.company",
        action: "editorial_signup",
      });
    sent.push(JSON.parse(init.body));
    if (failFirst && sent.length === 1) throw Error("ambiguous");
    return Response.json({ id: "synthetic-receipt" });
  };
  const deps = await createPrivateRuntime(env, http);
  return {
    sql,
    sent,
    deps,
    env,
    http,
    request: (path, body) => handleAudience(post(path, body), deps, { origin }),
  };
}
test("disabled deployment cannot capture", async (t) => {
  const s = await setup(t, "false");
  assert.equal(
    (
      await s.request("/api/audience/subscribe", {
        email: "reader@example.test",
        consent: true,
        botToken: "ok",
      })
    ).status,
    503,
  );
  assert.equal(s.sent.length, 0);
});
test("persistent signup, duplicate suppression, confirmation, replay and unsubscribe", async (t) => {
  const s = await setup(t);
  const body = { email: "reader@example.test", consent: true, botToken: "ok" };
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal(s.sent.length, 1);
  const token = s.sent[0].text.match(/#token=([a-f0-9]{64})/)[1];
  const before = s.sql.prepare("SELECT * FROM editorial_v2_subscriber").get();
  assert.equal(before.state, "pending");
  assert.notEqual(before.confirm_hash, token);
  assert.equal((await s.request("/api/audience/confirm", { token })).status, 200);
  assert.equal((await s.request("/api/audience/confirm", { token })).status, 400);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_v2_subscriber").get().state, "confirmed");
  const match = s.sent[0].text.match(/unsubscribe-editorial\.html#token=([a-f0-9]{64})/);
  assert.ok(match, "email must contain unsubscribe token");
  const unsub = match[1];
  assert.notEqual(unsub, token);
  const hash = Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(unsub)),
  ).toString("hex");
  assert.equal(before.unsubscribe_hash, hash);
  assert.equal((await s.request("/api/audience/unsubscribe", { token: unsub })).status, 200);
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal(s.sent.length, 1);
  assert.equal(
    s.sql.prepare("SELECT state FROM editorial_v2_subscriber").get().state,
    "unsubscribed",
  );
});
test("expired confirmation cannot activate subscriber", async (t) => {
  const s = await setup(t);
  await s.request("/api/audience/subscribe", {
    email: "reader@example.test",
    consent: true,
    botToken: "ok",
  });
  const token = s.sent[0].text.match(/#token=([a-f0-9]{64})/)[1];
  s.sql.exec("UPDATE editorial_v2_subscriber SET expires_at=0");
  assert.equal((await s.request("/api/audience/confirm", { token })).status, 400);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_v2_subscriber").get().state, "pending");
});
test("public signup preserves an expired pending confirmation and its cancellation", async (t) => {
  const s = await setup(t, "true", true);
  const body = { email: "reader@example.test", consent: true, botToken: "ok" };
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 503);
  const old = s.sent[0].text.match(/confirm-editorial\.html#token=([a-f0-9]{64})/)[1];
  const cancel = s.sent[0].text.match(/unsubscribe-editorial\.html#token=([a-f0-9]{64})/)[1];
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal(s.sent.length, 1);
  s.sql.exec("UPDATE editorial_v2_subscriber SET expires_at=0");
  const original = s.sql.prepare("SELECT * FROM editorial_v2_subscriber").get();
  const results = await Promise.all([
    s.request("/api/audience/subscribe", body),
    s.request("/api/audience/subscribe", body),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    [202, 202],
  );
  assert.equal(s.sent.length, 1);
  assert.deepEqual(s.sql.prepare("SELECT * FROM editorial_v2_subscriber").get(), original);
  assert.equal((await s.request("/api/audience/confirm", { token: old })).status, 400);
  assert.equal((await s.request("/api/audience/unsubscribe", { token: cancel })).status, 200);
  s.sql.exec("UPDATE editorial_v2_subscriber SET expires_at=0");
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal(s.sent.length, 1);
  assert.equal(
    s.sql.prepare("SELECT state FROM editorial_v2_subscriber").get().state,
    "unsubscribed",
  );
});

test("consent transitions and three suppression tasks are atomic and replay safe", async (t) => {
  const s = await setup(t);
  const body = { email: "reader@example.test", consent: true, botToken: "ok" };
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  const confirm = s.sent[0].text.match(/confirm-editorial\.html#token=([a-f0-9]{64})/)[1];
  const cancel = s.sent[0].text.match(/unsubscribe-editorial\.html#token=([a-f0-9]{64})/)[1];
  assert.equal((await s.request("/api/audience/confirm", { token: confirm })).status, 200);
  assert.equal((await s.request("/api/audience/unsubscribe", { token: cancel })).status, 200);
  assert.equal((await s.request("/api/audience/unsubscribe", { token: cancel })).status, 400);
  assert.deepEqual(
    s.sql
      .prepare("SELECT event FROM editorial_v2_consent_event ORDER BY rowid")
      .all()
      .map((r) => r.event),
    ["requested", "confirmed", "suppressed"],
  );
  assert.deepEqual(
    s.sql
      .prepare("SELECT provider,state FROM editorial_v2_suppression_outbox ORDER BY provider")
      .all()
      .map((r) => [r.provider, r.state]),
    [
      ["beehiiv", "pending"],
      ["mailchimp", "pending"],
      ["resend", "pending"],
    ],
  );
  assert.equal(
    s.sql.prepare("SELECT COUNT(*) AS n FROM editorial_v2_suppression_outbox").get().n,
    3,
  );
});
test("failed suppression outbox write rolls back unsubscribe and does not claim success", async (t) => {
  const s = await setup(t);
  await s.request("/api/audience/subscribe", {
    email: "reader@example.test",
    consent: true,
    botToken: "ok",
  });
  const cancel = s.sent[0].text.match(/unsubscribe-editorial\.html#token=([a-f0-9]{64})/)[1];
  s.sql.exec(
    "CREATE TRIGGER fail_outbox BEFORE INSERT ON editorial_v2_suppression_outbox BEGIN SELECT RAISE(ABORT,'synthetic failure'); END",
  );
  assert.equal((await s.request("/api/audience/unsubscribe", { token: cancel })).status, 503);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_v2_subscriber").get().state, "pending");
  assert.equal(
    s.sql
      .prepare("SELECT COUNT(*) AS n FROM editorial_v2_consent_event WHERE event='suppressed'")
      .get().n,
    0,
  );
});

test("encrypted storage contains neither the address nor a plaintext history column", async (t) => {
  const s = await setup(t);
  const body = { email: "reader@example.test", consent: true, botToken: "ok" };
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  const row = s.sql.prepare("SELECT * FROM editorial_v2_subscriber").get();
  assert.match(row.subscriber_id, /^[a-f0-9]{64}$/);
  assert.match(row.email_ciphertext, /^v2:/);
  assert.ok(!JSON.stringify(row).includes(body.email));
  assert.equal(s.sql.prepare("SELECT COUNT(*) AS n FROM editorial_subscriber").get().n, 0);
  const p = createSubscriberPrivacy({
    identityKey: s.env.AUDIENCE_IDENTITY_KEY,
    encryptionKey: s.env.AUDIENCE_ENCRYPTION_KEY,
  });
  assert.equal(
    await p.open({ id: row.subscriber_id, ciphertext: row.email_ciphertext }),
    body.email,
  );
  // Inject a trusted legacy rotation to exercise encrypted history without a public resend.
  s.sql
    .prepare("UPDATE editorial_v2_subscriber SET unsubscribe_hash=? WHERE subscriber_id=?")
    .run("f".repeat(64), row.subscriber_id);
  const history = s.sql.prepare("SELECT * FROM editorial_v2_confirmation_history").get();
  assert.equal(history.subscriber_id, row.subscriber_id);
  assert.ok(!JSON.stringify(history).includes(body.email));
});

test("wrong keys, missing sentinel, and legacy data block capture", async (t) => {
  for (const overrides of [
    { AUDIENCE_IDENTITY_KEY: "33".repeat(32) },
    { AUDIENCE_ENCRYPTION_KEY: "44".repeat(32) },
    { PRIVATE_STORAGE_READY: "false" },
  ]) {
    const s = await setup(t, "true", false, overrides);
    assert.equal(s.deps.ready, false);
    assert.equal(s.sent.length, 0);
  }
  const s = await setup(t);
  s.sql.exec("UPDATE editorial_v2_storage_guard SET email_ciphertext='v2:broken'");
  assert.equal((await createPrivateRuntime(s.env, s.http)).ready, false);
  const legacy = await setup(t);
  legacy.sql.exec(
    "INSERT INTO editorial_subscriber(email,state,confirm_hash,consent_version,source,created_at,expires_at) VALUES('legacy@example.test','pending','legacy-hash','v1','the-edit',1,2)",
  );
  assert.equal((await createPrivateRuntime(legacy.env, legacy.http)).ready, false);
});
