import { test } from "node:test";
import assert from "node:assert/strict";
import { executeResendDraft } from "./resend-draft.mjs";
import { draftRequest } from "./drafts.mjs";

const id = "00000000-0000-4000-8000-000000000001";
const edition = { title: "The Edit", html: "<p>Synthetic draft</p>" };
const config = {
  segmentId: "00000000-0000-4000-8000-000000000002",
  from: "editorial@jussco.company",
};
const request = draftRequest("resend", edition, config);
const readback = {
  id,
  object: "broadcast",
  status: "draft",
  sent_at: null,
  scheduled_at: null,
  segment_id: request.body.segment_id,
  from: request.body.from,
  subject: request.body.subject,
  html: request.body.html,
};
function setup(claimed = true, result = readback) {
  const calls = [];
  const settled = [];
  const store = {
    claim: async () => claimed,
    settle: async (...args) => {
      settled.push(args);
      return true;
    },
  };
  const http = async (url, options) => {
    calls.push({ url, options });
    return Response.json(options.method === "POST" ? { id } : result);
  };
  return {
    calls,
    settled,
    input: { approvalId: "approval-1", edition, config, store, apiKey: "synthetic", http, now: 1 },
  };
}

test("approved draft is created once and independently read back", async () => {
  const s = setup();
  assert.deepEqual(await executeResendDraft(s.input), { state: "draft", providerId: id });
  assert.deepEqual(
    s.calls.map((c) => [c.options.method, c.url]),
    [
      ["POST", "https://api.resend.com/broadcasts"],
      ["GET", "https://api.resend.com/broadcasts/" + id],
    ],
  );
  assert.equal(JSON.parse(s.calls[0].options.body).send, false);
  assert.ok(s.calls.every((c) => c.options.redirect === "error"));
});

test("unapproved request never touches the provider", async () => {
  const s = setup(false);
  assert.equal((await executeResendDraft(s.input)).state, "blocked");
  assert.equal(s.calls.length, 0);
});

test("unexpected recipient, content, sent or scheduled state requires review", async () => {
  for (const change of [
    { segment_id: "wrong" },
    { html: "changed" },
    { status: "sent" },
    { scheduled_at: "tomorrow" },
    { sent_at: "now" },
  ]) {
    const s = setup(true, { ...readback, ...change });
    assert.equal((await executeResendDraft(s.input)).state, "needs_review");
    assert.equal(s.settled[0][1], "needs_review");
    assert.equal(s.calls.length, 2);
  }
});

test("missing credential never calls the provider", async () => {
  const s = setup();
  assert.equal((await executeResendDraft({ ...s.input, apiKey: "" })).state, "blocked");
  assert.equal(s.calls.length, 0);
});
