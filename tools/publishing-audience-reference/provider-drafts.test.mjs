import { test } from "node:test";
import assert from "node:assert/strict";
import { executeMailchimpDraft, executeBeehiivDraft } from "./provider-drafts.mjs";
import { draftRequest } from "./drafts.mjs";
const edition = {
  title: "Synthetic edition",
  html: '<p>Example <a href="*|UNSUB|*">Unsubscribe</a></p>',
};
const mc = { server: "us21", listId: "list1", segmentId: 9, from: "editorial@jussco.company" };
const bh = { publicationId: "pub_00000000-0000-4000-8000-000000000001" };
const postId = "post_00000000-0000-4000-8000-000000000002";
function fixture(responses, allowed = true) {
  const calls = [];
  const settlements = [];
  const recorded = [];
  const store = {
    claim: async () => allowed,
    recordProviderId: async (...args) => {
      recorded.push(args);
      return true;
    },
    settle: async (...args) => {
      settlements.push(args);
      return true;
    },
  };
  return {
    calls,
    settlements,
    recorded,
    input: {
      approvalId: "approved-1",
      edition,
      store,
      apiKey: "synthetic",
      now: 10,
      http: async (url, options) => {
        calls.push({ url, ...options });
        assert.ok(responses.length, "unexpected HTTP call");
        return responses.shift();
      },
    },
  };
}
const mcInfo = {
  id: "campaign1",
  status: "save",
  emails_sent: 0,
  recipients: draftRequest("mailchimp", edition, mc).body.recipients,
  settings: draftRequest("mailchimp", edition, mc).body.settings,
  tracking: draftRequest("mailchimp", edition, mc).body.tracking,
};
test("Mailchimp creates only a draft, verifies targeting, sets content, and reads back", async () => {
  const f = fixture([
    Response.json({ id: "campaign1" }),
    Response.json(mcInfo),
    Response.json({}),
    Response.json(mcInfo),
    Response.json({ html: edition.html }),
  ]);
  assert.deepEqual(await executeMailchimpDraft({ ...f.input, config: mc }), {
    state: "draft",
    providerId: "campaign1",
  });
  assert.deepEqual(
    f.calls.map((c) => c.method),
    ["POST", "GET", "PUT", "GET", "GET"],
  );
  assert.ok(
    f.calls.every(
      (c) =>
        c.url.startsWith("https://us21.api.mailchimp.com/3.0/campaigns") && c.redirect === "error",
    ),
  );
  assert.deepEqual(JSON.parse(f.calls[2].body), { html: edition.html });
  assert.deepEqual(f.recorded, [["approved-1", "campaign1"]]);
});
test("Mailchimp unexpected state prevents content write and retains draft ID for review", async () => {
  const f = fixture([
    Response.json({ id: "campaign1" }),
    Response.json({ ...mcInfo, status: "sent" }),
  ]);
  assert.equal((await executeMailchimpDraft({ ...f.input, config: mc })).state, "needs_review");
  assert.equal(f.calls.length, 2);
  assert.deepEqual(f.settlements[0], ["approved-1", "needs_review", "campaign1"]);
});
test("Beehiiv sends explicit draft status and stores asynchronous ID for reconciliation", async () => {
  const f = fixture([
    Response.json({ data: { id: postId } }, { status: 201 }),
    new Response(null, { status: 202 }),
  ]);
  assert.equal((await executeBeehiivDraft({ ...f.input, config: bh })).state, "needs_review");
  assert.equal(JSON.parse(f.calls[0].body).status, "draft");
  assert.equal(f.calls.length, 2);
  assert.deepEqual(f.settlements[0], ["approved-1", "needs_review", postId]);
  assert.deepEqual(f.recorded, [["approved-1", postId]]);
});
test("Beehiiv verifies draft identity and exact content; transformed content requires review", async () => {
  for (const html of [edition.html, "changed"]) {
    const f = fixture([
      Response.json({ data: { id: postId } }, { status: 201 }),
      Response.json({
        data: {
          id: postId,
          status: "draft",
          title: edition.title,
          content: { free: { email: html, web: html } },
        },
      }),
    ]);
    const result = await executeBeehiivDraft({ ...f.input, config: bh });
    assert.equal(result.state, html === edition.html ? "draft" : "needs_review");
    assert.equal(f.calls.length, 2);
  }
});
test("no approval or missing credential means no provider HTTP call", async () => {
  const f = fixture([], false);
  assert.equal((await executeMailchimpDraft({ ...f.input, config: mc })).state, "blocked");
  assert.equal(
    (await executeBeehiivDraft({ ...f.input, config: bh, apiKey: "" })).state,
    "blocked",
  );
  assert.equal(f.calls.length, 0);
});

test("beehiiv and Mailchimp stop before further HTTP if draft ID persistence fails", async () => {
  for (const [execute, config, response] of [
    [executeBeehiivDraft, bh, Response.json({ data: { id: postId } }, { status: 201 })],
    [executeMailchimpDraft, mc, Response.json({ id: "campaign1" })],
  ]) {
    const f = fixture([response]);
    f.input.store.recordProviderId = async () => false;
    const result = await execute({ ...f.input, config });
    assert.equal(result.state, "needs_review");
    assert.deepEqual(
      f.calls.map((c) => c.method),
      ["POST"],
    );
    assert.equal(f.settlements[0][1], "needs_review");
  }
});
