import { test } from "node:test";
import assert from "node:assert/strict";
import { verifySignupBot, sendResendConfirmation } from "./integrations.mjs";
const config = { secret: "synthetic-secret", hostname: "www.jussco.company" };
test("Turnstile verifies hostname and action", async () => {
  for (const data of [
    { success: true, hostname: "www.jussco.company", action: "editorial_signup" },
    { success: true, hostname: "other.example", action: "editorial_signup" },
    { success: true, hostname: "www.jussco.company", action: "other" },
    { success: false },
  ]) {
    const actual = await verifySignupBot("synthetic", config, async (url, init) => {
      assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
      assert.equal(init.redirect, "error");
      return Response.json(data);
    });
    assert.equal(
      actual,
      data.success && data.hostname === config.hostname && data.action === "editorial_signup",
    );
  }
});
test("Turnstile fails closed on network failure and missing credentials", async () => {
  assert.equal(
    await verifySignupBot("synthetic", config, async () => {
      throw Error("offline");
    }),
    false,
  );
  assert.equal(
    await verifySignupBot("synthetic", {}, async () => {
      throw Error("must not call");
    }),
    false,
  );
});
const sender = { apiKey: "synthetic-key", from: "editorial@jussco.company" };
const message = {
  email: "reader@example.test",
  token: "a".repeat(64),
  unsubscribeToken: "b".repeat(64),
};
test("Resend uses fixed endpoint, stable idempotency key and first-party confirmation URL", async () => {
  let key;
  const http = async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.Authorization, "Bearer synthetic-key");
    assert.equal(init.headers["Idempotency-Key"].length, 77);
    if (key) assert.equal(init.headers["Idempotency-Key"], key);
    key = init.headers["Idempotency-Key"];
    const p = JSON.parse(init.body);
    assert.equal(p.from, "editorial@jussco.company");
    assert.deepEqual(p.to, [message.email]);
    assert.ok(p.text.includes("https://www.jussco.company/confirm-editorial.html#token="));
    return Response.json({ id: "synthetic-message" });
  };
  assert.deepEqual(await sendResendConfirmation(message, sender, http), {
    accepted: true,
    providerMessageId: "synthetic-message",
  });
  await sendResendConfirmation(message, sender, http);
});
test("invalid inputs never reach provider", async () => {
  for (const [m, c] of [
    [{ ...message, token: "bad" }, sender],
    [message, { ...sender, from: "other@other.example" }],
    [message, { ...sender, apiKey: "" }],
  ])
    await assert.rejects(
      sendResendConfirmation(m, c, async () => {
        assert.fail("provider called");
      }),
      /invalid_confirmation_config/,
    );
});
test("ambiguous and malformed provider outcomes do not report acceptance", async () => {
  for (const http of [
    async () => {
      throw Error("offline");
    },
    async () => new Response("", { status: 503 }),
    async () => Response.json({}),
  ])
    await assert.rejects(
      sendResendConfirmation(message, sender, http),
      /confirmation_outcome_unknown/,
    );
});
