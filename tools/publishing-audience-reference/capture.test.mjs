import { test } from "node:test";
import assert from "node:assert/strict";
import { handleAudience, captureReady } from "./capture.mjs";
const base = "https://www.jussco.company";
function deps() {
  let entries = [];
  let sends = [];
  return {
    entries,
    sends,
    ready: true,
    verifyBot: async (t) => t === "ok",
    createPending: async (x) => {
      entries.push(x);
      return true;
    },
    sendConfirmation: async (x) => {
      sends.push(x);
      return { accepted: true };
    },
    confirm: async (token) => token === "valid",
    unsubscribe: async (token) => token === "valid",
  };
}
const post = (path, body, origin = base) =>
  new Request(base + path, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const cfg = { origin: base };
test("missing readiness fails closed", async () => {
  const d = deps();
  d.ready = false;
  assert.equal(captureReady(d), false);
  assert.equal(
    (
      await handleAudience(
        post("/api/audience/subscribe", { email: "a@example.test", consent: true }),
        d,
        cfg,
      )
    ).status,
    503,
  );
  assert.equal(d.entries.length, 0);
});
test("wrong origin, missing consent and bot token are rejected", async () => {
  const d = deps();
  for (const r of [
    post("/api/audience/subscribe", {}, "https://other.test"),
    post("/api/audience/subscribe", { email: "a@example.test", consent: false, botToken: "ok" }),
    post("/api/audience/subscribe", { email: "a@example.test", consent: true }),
  ])
    assert.equal((await handleAudience(r, d, cfg)).status >= 400, true);
  assert.equal(d.entries.length, 0);
});
test("confirmed request produces a pending record and one transactional send", async () => {
  const d = deps();
  const r = await handleAudience(
    post("/api/audience/subscribe", {
      email: "A@example.test",
      consent: true,
      botToken: "ok",
      source: "the-edit",
    }),
    d,
    cfg,
  );
  assert.equal(r.status, 202);
  assert.deepEqual(await r.json(), { status: "confirmation_pending" });
  assert.equal(d.entries[0].email, "a@example.test");
  assert.equal(d.entries[0].consentVersion, "jussco-editorial-v1");
  assert.equal(d.sends.length, 1);
  assert.notEqual(d.sends[0].token, d.entries[0].tokenHash);
  assert.equal(d.entries[0].tokenHash.length, 64);
});
test("duplicate claim does not send again", async () => {
  const d = deps();
  d.createPending = async () => false;
  const r = await handleAudience(
    post("/api/audience/subscribe", { email: "a@example.test", consent: true, botToken: "ok" }),
    d,
    cfg,
  );
  assert.equal(r.status, 202);
  assert.equal(d.sends.length, 0);
});
test("provider ambiguity never reports confirmation pending", async () => {
  const d = deps();
  d.sendConfirmation = async () => {
    throw Error("network");
  };
  assert.equal(
    (
      await handleAudience(
        post("/api/audience/subscribe", { email: "a@example.test", consent: true, botToken: "ok" }),
        d,
        cfg,
      )
    ).status,
    503,
  );
});
test("confirmation requires POST; unsubscribe independent of sending readiness", async () => {
  const d = deps();
  d.ready = false;
  assert.equal(
    (await handleAudience(new Request(base + "/api/audience/confirm?token=valid"), d, cfg)).status,
    405,
  );
  assert.equal(
    (await handleAudience(post("/api/audience/unsubscribe", { token: "valid" }), d, cfg)).status,
    200,
  );
});
