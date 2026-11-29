// Server-only import boundary. The FCR private key must never be available here.
const providers = new Set(["mailchimp", "resend", "beehiiv"]);
const fields = [
  "version",
  "issuer",
  "audience",
  "action",
  "id",
  "provider",
  "digest",
  "issuedAt",
  "expiresAt",
];
const time = (v) => Number.isSafeInteger(v) && v >= 0;
const encoded = (v, max) => typeof v === "string" && v.length <= max && /^[A-Za-z0-9_-]+$/.test(v);
const decode = (v) =>
  Uint8Array.from(atob(v.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function importEditorialGrant({ envelope, key, db, now = Date.now() }) {
  const payload = envelope?.payload;
  const signature = envelope?.signature;
  if (!time(now) || !encoded(payload, 4096) || !encoded(signature, 86)) return "blocked";
  if (key?.type !== "public" || key.algorithm?.name !== "Ed25519") return "blocked";
  let g;
  try {
    const sig = decode(signature);
    if (sig.length !== 64) return "blocked";
    const verified = await crypto.subtle.verify(
      "Ed25519",
      key,
      sig,
      new TextEncoder().encode(payload),
    );
    if (!verified) return "blocked";
    g = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(decode(payload)));
  } catch {
    return "blocked";
  }
  if (
    !g ||
    typeof g !== "object" ||
    Array.isArray(g) ||
    Object.keys(g).length !== fields.length ||
    !fields.every((f) => Object.hasOwn(g, f)) ||
    g.version !== 1 ||
    g.issuer !== "fcr" ||
    g.audience !== "jussco-editorial" ||
    g.action !== "editorial-draft-create" ||
    !providers.has(g.provider) ||
    typeof g.id !== "string" ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(g.id) ||
    typeof g.digest !== "string" ||
    !/^[a-f0-9]{64}$/.test(g.digest) ||
    !time(g.issuedAt) ||
    !time(g.expiresAt) ||
    g.issuedAt > now ||
    g.expiresAt <= now ||
    g.expiresAt - g.issuedAt > 30 * 60 * 1000
  )
    return "blocked";
  try {
    const result = await db
      .prepare(
        "INSERT INTO editorial_draft_approval(id,digest,provider,expires_at,state) VALUES (?,?,?,?,'approved') ON CONFLICT(id) DO NOTHING RETURNING 1 AS claimed",
      )
      .bind(g.id, g.digest, g.provider, g.expiresAt)
      .all();
    if (
      result.success !== true ||
      !Array.isArray(result.results) ||
      result.results.length > 1 ||
      result.results.some((r) => r.claimed !== 1)
    )
      return "needs_review";
    // Existing is not proof of matching content or a current approval.
    return result.results.length === 1 ? "imported" : "exists";
  } catch {
    return "needs_review";
  }
}
