// Server-only suppression processor. Never creates, subscribes, or sends.
const providers = new Set(["mailchimp", "resend", "beehiiv"]);
const hash = /^[a-f0-9]{64}$/;
const identifier = /^[A-Za-z0-9_-]{1,128}$/;

export const SUPPRESSION_SCHEMA = `CREATE TABLE IF NOT EXISTS editorial_v2_provider_contact (
 subscriber_id TEXT NOT NULL REFERENCES editorial_v2_subscriber(subscriber_id),
 provider TEXT NOT NULL CHECK(provider IN ('mailchimp','resend','beehiiv')),
 scope_id TEXT NOT NULL, contact_id TEXT NOT NULL,
 PRIMARY KEY(subscriber_id,provider),
 UNIQUE(provider,scope_id,contact_id)
);`;

async function rows(db, sql, ...args) {
  const result = await db
    .prepare(sql)
    .bind(...args)
    .all();
  if (result.success !== true || !Array.isArray(result.results) || result.results.length > 1)
    throw Error("unverified_suppression_result");
  return result.results;
}

// A mapping is established by a separate authorized membership verification flow.
// The adapter must independently verify existing membership identity before mutation.
export async function processSuppression({ db, privacy, provider, confirmHash, scopeId, adapter }) {
  if (
    !providers.has(provider) ||
    typeof confirmHash !== "string" ||
    !hash.test(confirmHash) ||
    typeof scopeId !== "string" ||
    !identifier.test(scopeId) ||
    typeof adapter?.suppressExisting !== "function" ||
    typeof privacy?.open !== "function"
  )
    return { state: "blocked" };
  try {
    // Claim into needs_review before the external call. A crash never triggers automatic retry.
    const claims = await rows(
      db,
      "UPDATE editorial_v2_suppression_outbox SET state='needs_review' WHERE confirm_hash=? AND provider=? AND state='pending' AND EXISTS (SELECT 1 FROM editorial_v2_subscriber s JOIN editorial_v2_provider_contact m ON m.subscriber_id=s.subscriber_id WHERE s.confirm_hash=editorial_v2_suppression_outbox.confirm_hash AND s.state='unsubscribed' AND m.provider=editorial_v2_suppression_outbox.provider AND m.scope_id=?) RETURNING 1 AS claimed",
      confirmHash,
      provider,
      scopeId,
    );
    if (claims.length === 0) return { state: "blocked" };
    if (claims[0].claimed !== 1) return { state: "needs_review" };
    const found = await rows(
      db,
      "SELECT s.subscriber_id,s.email_ciphertext,m.contact_id FROM editorial_v2_subscriber s JOIN editorial_v2_provider_contact m ON m.subscriber_id=s.subscriber_id WHERE s.confirm_hash=? AND s.state='unsubscribed' AND m.provider=? AND m.scope_id=?",
      confirmHash,
      provider,
      scopeId,
    );
    const row = found[0];
    if (!row || !identifier.test(row.contact_id)) return { state: "needs_review" };
    const email = await privacy.open({ id: row.subscriber_id, ciphertext: row.email_ciphertext });
    const receipt = await adapter.suppressExisting({ scopeId, contactId: row.contact_id, email });
    if (
      receipt?.state !== "suppressed" ||
      receipt.scopeId !== scopeId ||
      receipt.contactId !== row.contact_id
    )
      return { state: "needs_review" };
    const settled = await rows(
      db,
      "UPDATE editorial_v2_suppression_outbox SET state='synced' WHERE confirm_hash=? AND provider=? AND state='needs_review' RETURNING 1 AS claimed",
      confirmHash,
      provider,
    );
    return { state: settled[0]?.claimed === 1 ? "synced" : "needs_review" };
  } catch {
    // No plaintext addresses, provider response bodies, or credentials in receipts.
    return { state: "needs_review" };
  }
}
