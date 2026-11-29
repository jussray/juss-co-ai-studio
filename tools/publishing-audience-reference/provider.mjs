// Pure gate. Inputs must come from authenticated server-owned records, never a client.
// This does not send mail, claim a campaign, or establish live provider readiness.
const providers = {
  editorial: new Set(["mailchimp", "beehiiv", "resend"]),
  marketing: new Set(["mailchimp", "resend"]),
  confirmation: new Set(["cloudflare", "resend"]),
};
const digest = (v) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const deny = (reason) => ({ ok: false, reason });
export function authorizeDelivery({ campaign: c, approval: a, evidence: e, now } = {}) {
  if (!c || !a || !e || !Number.isSafeInteger(now) || now < 0) return deny("invalid_input");
  if (
    c.brand !== "jussco" ||
    typeof c.id !== "string" ||
    !c.id ||
    !digest(c.digest) ||
    !digest(c.audienceDigest) ||
    !Object.hasOwn(providers, c.purpose)
  )
    return deny("invalid_scope");
  if (
    a.state !== "approved" ||
    !Number.isSafeInteger(a.expiresAt) ||
    a.expiresAt <= now ||
    ["brand", "id", "digest", "audienceDigest", "purpose"].some((k) => a[k] !== c[k])
  )
    return deny("approval_required");
  if (!providers[c.purpose].has(a.provider) || e.provider !== a.provider)
    return deny("provider_not_authorized");
  if (
    !Number.isSafeInteger(e.checkedAt) ||
    e.checkedAt > now ||
    now - e.checkedAt > 300000 ||
    e.ready !== true ||
    e.checklistReady !== true
  )
    return deny("provider_unverified");
  if (
    e.audienceDigest !== c.audienceDigest ||
    e.consentVerified !== true ||
    e.suppressionSynced !== true
  )
    return deny("audience_unverified");
  return { ok: true, provider: a.provider };
}
