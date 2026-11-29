import { test } from "node:test";
import assert from "node:assert/strict";
import { createSuppressionAdapter } from "./suppression-adapters.mjs";

const email = "synthetic@example.test";
const uuid = "00000000-0000-4000-8000-000000000001";
const topic = "00000000-0000-4000-8000-000000000002";
const fixtures = [
  {
    provider: "mailchimp",
    scopeId: "list1",
    server: "us21",
    contactId: "a".repeat(32),
    method: "PATCH",
    body: { status: "unsubscribed" },
    read: (done) => ({
      id: "a".repeat(32),
      list_id: "list1",
      email_address: email,
      status: done ? "unsubscribed" : "subscribed",
    }),
  },
  {
    provider: "beehiiv",
    scopeId: "pub_" + uuid,
    contactId: "sub_" + uuid,
    method: "PUT",
    body: { unsubscribe: true },
    read: (done) => ({
      data: { id: "sub_" + uuid, email, status: done ? "inactive" : "active" },
    }),
  },
];

for (const f of fixtures) {
  test(f.provider + " verifies existing identity and reads back suppression", async () => {
    const calls = [];
    let done = false;
    const adapter = createSuppressionAdapter({
      ...f,
      apiKey: "synthetic",
      http: async (url, options) => {
        calls.push(options.method);
        assert.equal(options.redirect, "error");
        if (options.method === f.method) {
          assert.deepEqual(JSON.parse(options.body), f.body);
          done = true;
        }
        return Response.json(f.read(done));
      },
    });
    const result = await adapter.suppressExisting({ ...f, email });
    assert.equal(result.state, "suppressed");
    assert.deepEqual(calls, ["GET", f.method, "GET"]);
  });

  test(f.provider + " cannot mutate a mismatched contact", async () => {
    const calls = [];
    const adapter = createSuppressionAdapter({
      ...f,
      apiKey: "synthetic",
      http: async (_url, options) => {
        calls.push(options.method);
        return Response.json(f.read(false));
      },
    });
    await assert.rejects(adapter.suppressExisting({ ...f, email: "different@example.test" }));
    assert.deepEqual(calls, ["GET"]);
    await assert.rejects(adapter.suppressExisting({ ...f, email, scopeId: "other" }));
    assert.deepEqual(calls, ["GET"]);
  });
}

test("Resend opts out only the mapped editorial topic and verifies the result", async () => {
  const writes = [];
  let optedOut = false;
  const adapter = createSuppressionAdapter({
    provider: "resend",
    scopeId: topic,
    apiKey: "synthetic",
    http: async (url, options) => {
      if (options.method === "PATCH") {
        writes.push({ url, body: JSON.parse(options.body) });
        optedOut = true;
        return Response.json({});
      }
      if (url.endsWith("/topics"))
        return Response.json({
          has_more: false,
          data: [{ id: topic, subscription: optedOut ? "opt_out" : "opt_in" }],
        });
      return Response.json({ id: uuid, email });
    },
  });
  assert.equal(
    (await adapter.suppressExisting({ scopeId: topic, contactId: uuid, email })).state,
    "suppressed",
  );
  assert.deepEqual(writes, [
    {
      url: "https://api.resend.com/contacts/" + uuid + "/topics",
      body: [{ id: topic, subscription: "opt_out" }],
    },
  ]);
});

test("a successful write without verified readback is not suppression proof", async () => {
  const f = fixtures[0];
  const adapter = createSuppressionAdapter({
    ...f,
    apiKey: "synthetic",
    http: async () => Response.json(f.read(false)),
  });
  await assert.rejects(adapter.suppressExisting({ ...f, email }), /suppression_unverified/);
});
