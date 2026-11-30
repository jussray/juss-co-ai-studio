import { test } from "node:test";
import assert from "node:assert/strict";
import { draftRequest } from "./drafts.mjs";

const edition = { title: "The Edit", html: "<p>Editorial preview.</p>" };
const mailchimp = {
  server: "us21",
  listId: "list123",
  segmentId: 7,
  from: "editorial@jussco.company",
};
const resend = { segmentId: "00000000-0000-4000-8000-000000000000", from: mailchimp.from };
const beehiiv = { publicationId: "pub_00000000-0000-4000-8000-000000000000" };

test("Mailchimp draft is explicitly segmented and never schedules or sends", () => {
  const r = draftRequest("mailchimp", edition, mailchimp);
  assert.equal(r.url, "https://us21.api.mailchimp.com/3.0/campaigns");
  assert.equal(r.body.recipients.segment_opts.saved_segment_id, 7);
  assert.equal(r.body.settings.from_name, "Juss & Co. — The Edit");
  assert.equal(r.body.tracking.opens, false);
  assert.equal(r.body.tracking.html_clicks, false);
});

test("Resend draft includes unsubscribe and does not send", () => {
  const r = draftRequest("resend", { ...edition, send: true }, resend);
  assert.equal(r.url, "https://api.resend.com/broadcasts");
  assert.equal(r.body.send, false);
  assert.ok(r.body.html.includes("{{{RESEND_UNSUBSCRIBE_URL}}}"));
  assert.equal(Object.hasOwn(r.body, "scheduled_at"), false);
});

test("Beehiiv is draft-only even if input requests publishing", () => {
  const r = draftRequest("beehiiv", { ...edition, status: "confirmed" }, beehiiv);
  assert.equal(r.body.status, "draft");
  assert.equal(r.body.email_capture_type_override, "none");
  assert.equal(Object.hasOwn(r.body, "scheduled_at"), false);
});

test("invalid provider, target, sender or host cannot produce a request", () => {
  assert.throws(() => draftRequest("unknown", edition, {}));
  assert.throws(() => draftRequest("mailchimp", edition, { ...mailchimp, server: "evil.test" }));
  assert.throws(() => draftRequest("mailchimp", edition, { ...mailchimp, segmentId: 0 }));
  assert.throws(() => draftRequest("resend", edition, { ...resend, from: "fake@other.test" }));
  assert.throws(() => draftRequest("beehiiv", edition, { publicationId: "../../bad" }));
});
