import { test } from "node:test";
import assert from "node:assert/strict";
import { authorizeDelivery } from "./provider.mjs";
const now = 1000000;
const campaign = {
  brand: "jussco",
  id: "c1",
  digest: "a".repeat(64),
  audienceDigest: "b".repeat(64),
  purpose: "editorial",
};
const approval = { ...campaign, provider: "mailchimp", state: "approved", expiresAt: now + 1000 };
const evidence = {
  provider: "mailchimp",
  checkedAt: now,
  ready: true,
  suppressionSynced: true,
  consentVerified: true,
  audienceDigest: campaign.audienceDigest,
  checklistReady: true,
};
const input = { campaign, approval, evidence, now };
test("Mailchimp can deliver an approved editorial campaign", () =>
  assert.deepEqual(authorizeDelivery(input), { ok: true, provider: "mailchimp" }));
test("marketing never routes to Cloudflare", () =>
  assert.equal(
    authorizeDelivery({
      ...input,
      approval: { ...approval, provider: "cloudflare" },
      evidence: { ...evidence, provider: "cloudflare" },
    }).ok,
    false,
  ));
test("unverified, stale and future evidence fail closed", () => {
  for (const e of [
    { ...evidence, ready: false },
    { ...evidence, checkedAt: now - 300001 },
    { ...evidence, checkedAt: now + 1 },
    { ...evidence, suppressionSynced: false },
    { ...evidence, consentVerified: false },
    { ...evidence, checklistReady: false },
  ])
    assert.equal(authorizeDelivery({ ...input, evidence: e }).ok, false);
});
test("changed content, audience, provider and expiry require a new approval", () => {
  for (const a of [
    { ...approval, digest: "c".repeat(64) },
    { ...approval, audienceDigest: "c".repeat(64) },
    { ...approval, provider: "beehiiv" },
    { ...approval, expiresAt: now },
    { ...approval, state: "revoked" },
  ])
    assert.equal(authorizeDelivery({ ...input, approval: a }).ok, false);
});
test("protected projects and unknown purposes fail closed", () => {
  for (const c of [
    { ...campaign, brand: "sekret-bip" },
    { ...campaign, purpose: "unknown" },
  ])
    assert.equal(
      authorizeDelivery({ ...input, campaign: c, approval: { ...approval, ...c } }).ok,
      false,
    );
});
test("Resend supports explicit editorial, marketing and confirmation approvals", () => {
  for (const purpose of ["editorial", "marketing", "confirmation"]) {
    const c = { ...campaign, purpose };
    assert.deepEqual(
      authorizeDelivery({
        ...input,
        campaign: c,
        approval: { ...approval, ...c, provider: "resend" },
        evidence: { ...evidence, provider: "resend" },
      }),
      { ok: true, provider: "resend" },
    );
  }
});
test("Resend cannot silently replace an approved Mailchimp provider", () =>
  assert.equal(
    authorizeDelivery({ ...input, evidence: { ...evidence, provider: "resend" } }).ok,
    false,
  ));
