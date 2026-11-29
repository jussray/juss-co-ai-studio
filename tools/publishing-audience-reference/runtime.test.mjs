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
function setup(t, live = "true") {
  const sql = new DatabaseSync(":memory:");
  sql.exec(SCHEMA);
  t.after(() => sql.close());
  const DB = {
    prepare: (q) => ({
      bind: (...args) => ({
        run: async () => ({
          success: true,
          meta: { changes: Number(sql.prepare(q).run(...args).changes) },
        }),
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
