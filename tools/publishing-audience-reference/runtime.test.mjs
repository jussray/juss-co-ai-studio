import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { SCHEMA, createRuntime } from "./runtime.mjs";
import { handleAudience } from "./capture.mjs";
const origin = "https://www.jussco.company";
const post = (path, body) =>
  new Request(origin + path, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
function setup(t, live = "true", failFirst = false) {
  const sql = new DatabaseSync(":memory:");
  sql.exec(SCHEMA);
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
  const deps = createRuntime(env, http);
  return {
    sql,
    sent,
    deps,
    request: (path, body) => handleAudience(post(path, body), deps, { origin }),
  };
}
test("disabled deployment cannot capture", async (t) => {
  const s = setup(t, "false");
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
  const s = setup(t);
  const body = { email: "reader@example.test", consent: true, botToken: "ok" };
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal(s.sent.length, 1);
  const token = s.sent[0].text.match(/#token=([a-f0-9]{64})/)[1];
  const before = s.sql.prepare("SELECT * FROM editorial_subscriber").get();
  assert.equal(before.state, "pending");
  assert.notEqual(before.confirm_hash, token);
  assert.equal((await s.request("/api/audience/confirm", { token })).status, 200);
  assert.equal((await s.request("/api/audience/confirm", { token })).status, 400);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_subscriber").get().state, "confirmed");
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
  assert.equal(s.sql.prepare("SELECT state FROM editorial_subscriber").get().state, "unsubscribed");
});
test("expired confirmation cannot activate subscriber", async (t) => {
  const s = setup(t);
  await s.request("/api/audience/subscribe", {
    email: "reader@example.test",
    consent: true,
    botToken: "ok",
  });
  const token = s.sent[0].text.match(/#token=([a-f0-9]{64})/)[1];
  s.sql.exec("UPDATE editorial_subscriber SET expires_at=0");
  assert.equal((await s.request("/api/audience/confirm", { token })).status, 400);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_subscriber").get().state, "pending");
});
test("explicit recovery after expiry rotates confirmation and preserves cancellation", async (t) => {
  const s = setup(t, "true", true);
  const body = { email: "reader@example.test", consent: true, botToken: "ok" };
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 503);
  const old = s.sent[0].text.match(/confirm-editorial\.html#token=([a-f0-9]{64})/)[1];
  const cancel = s.sent[0].text.match(/unsubscribe-editorial\.html#token=([a-f0-9]{64})/)[1];
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal(s.sent.length, 1);
  s.sql.exec("UPDATE editorial_subscriber SET expires_at=0");
  const results = await Promise.all([
    s.request("/api/audience/subscribe", body),
    s.request("/api/audience/subscribe", body),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    [202, 202],
  );
  assert.equal(s.sent.length, 2);
  const fresh = s.sent[1].text.match(/confirm-editorial\.html#token=([a-f0-9]{64})/)[1];
  assert.notEqual(old, fresh);
  assert.equal((await s.request("/api/audience/confirm", { token: old })).status, 400);
  assert.equal((await s.request("/api/audience/confirm", { token: fresh })).status, 200);
  assert.equal((await s.request("/api/audience/unsubscribe", { token: cancel })).status, 200);
  s.sql.exec("UPDATE editorial_subscriber SET expires_at=0");
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  assert.equal(s.sent.length, 2);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_subscriber").get().state, "unsubscribed");
});

test("consent transitions and three suppression tasks are atomic and replay safe", async (t) => {
  const s = setup(t);
  const body = { email: "reader@example.test", consent: true, botToken: "ok" };
  assert.equal((await s.request("/api/audience/subscribe", body)).status, 202);
  const confirm = s.sent[0].text.match(/confirm-editorial\.html#token=([a-f0-9]{64})/)[1];
  const cancel = s.sent[0].text.match(/unsubscribe-editorial\.html#token=([a-f0-9]{64})/)[1];
  assert.equal((await s.request("/api/audience/confirm", { token: confirm })).status, 200);
  assert.equal((await s.request("/api/audience/unsubscribe", { token: cancel })).status, 200);
  assert.equal((await s.request("/api/audience/unsubscribe", { token: cancel })).status, 400);
  assert.deepEqual(
    s.sql
      .prepare("SELECT event FROM editorial_consent_event ORDER BY rowid")
      .all()
      .map((r) => r.event),
    ["requested", "confirmed", "suppressed"],
  );
  assert.deepEqual(
    s.sql
      .prepare("SELECT provider,state FROM editorial_suppression_outbox ORDER BY provider")
      .all()
      .map((r) => [r.provider, r.state]),
    [
      ["beehiiv", "pending"],
      ["mailchimp", "pending"],
      ["resend", "pending"],
    ],
  );
  assert.equal(s.sql.prepare("SELECT COUNT(*) AS n FROM editorial_suppression_outbox").get().n, 3);
});
test("failed suppression outbox write rolls back unsubscribe and does not claim success", async (t) => {
  const s = setup(t);
  await s.request("/api/audience/subscribe", {
    email: "reader@example.test",
    consent: true,
    botToken: "ok",
  });
  const cancel = s.sent[0].text.match(/unsubscribe-editorial\.html#token=([a-f0-9]{64})/)[1];
  s.sql.exec(
    "CREATE TRIGGER fail_outbox BEFORE INSERT ON editorial_suppression_outbox BEGIN SELECT RAISE(ABORT,'synthetic failure'); END",
  );
  assert.equal((await s.request("/api/audience/unsubscribe", { token: cancel })).status, 503);
  assert.equal(s.sql.prepare("SELECT state FROM editorial_subscriber").get().state, "pending");
  assert.equal(
    s.sql
      .prepare("SELECT COUNT(*) AS n FROM editorial_consent_event WHERE event='suppressed'")
      .get().n,
    0,
  );
});
