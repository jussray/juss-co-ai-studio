import { test } from "node:test";
import assert from "node:assert/strict";
import { draftDigest } from "./draft-execution.mjs";
import { draftRequest } from "./drafts.mjs";
import { executeTopicBoundResendDraft } from "./resend-topic-draft.mjs";

const uid = (n) => "00000000-0000-4000-8000-00000000000" + n;
const config = {
  topicId: uid(1),
  templateId: uid(2),
  segmentId: uid(3),
  from: "editorial@jussco.company",
};
const edition = { title: "Synthetic editorial", html: "<p>Proof only.</p>" };
const id = uid(4);
const body = draftRequest("resend", edition, config).body;
const template = {
  object: "broadcast",
  id: config.templateId,
  topic_id: config.topicId,
  segment_id: config.segmentId,
  from: body.from,
  status: "draft",
  scheduled_at: null,
  sent_at: null,
  reply_to: null,
  preview_text: null,
  subject: "The Edit draft template",
  html: "<p>The Edit draft template.</p>",
};
async function fixture(responses) {
  const digest = await draftDigest("resend", edition, config);
  const calls = [];
  let claimed = false;
  const store = {
    async claim(_id, requestedDigest) {
      if (claimed || requestedDigest !== digest) return false;
      claimed = true;
      return true;
    },
    async settle() {
      return true;
    },
  };
  const http = async (url, options) => {
    calls.push({ url, method: options.method, body: options.body });
    assert.ok(responses.length);
    return Response.json(responses.shift());
  };
  return {
    calls,
    input: { approvalId: "proof", edition, config, store, apiKey: "synthetic", http, now: 1 },
  };
}
test("duplicate preserves exact topic and segment; only the new draft is patched", async () => {
  const f = await fixture([
    template,
    { id },
    { ...template, id },
    { id },
    { ...template, id, subject: body.subject, html: body.html },
  ]);
  assert.deepEqual(await executeTopicBoundResendDraft(f.input), { state: "draft", providerId: id });
  assert.deepEqual(
    f.calls.map((c) => c.method),
    ["GET", "POST", "GET", "PATCH", "GET"],
  );
  assert.match(f.calls[1].url, /\/duplicate$/);
  assert.equal(f.calls[3].url, "https://api.resend.com/broadcasts/" + id);
  assert.deepEqual(JSON.parse(f.calls[3].body), { subject: body.subject, html: body.html });
});
test("different approved topic cannot claim the grant", async () => {
  const f = await fixture([]);
  assert.equal(
    (
      await executeTopicBoundResendDraft({
        ...f.input,
        config: { ...config, topicId: uid(5) },
      })
    ).state,
    "blocked",
  );
  assert.equal(f.calls.length, 0);
});
test("mismatched source cannot be duplicated", async () => {
  const f = await fixture([{ ...template, topic_id: uid(5) }]);
  assert.equal((await executeTopicBoundResendDraft(f.input)).state, "needs_review");
  assert.equal(f.calls.length, 1);
});
test("copied wrong topic or content remains in review without another write", async () => {
  const f = await fixture([template, { id }, { ...template, id, topic_id: uid(5) }]);
  assert.equal((await executeTopicBoundResendDraft(f.input)).state, "needs_review");
  assert.equal(f.calls.length, 3);
});
