import { handleAudience } from "./capture.mjs";
import { createSubscriberPrivacy, privacyConfigured } from "./privacy.mjs";
import { createRuntime as createLegacyRuntime } from "./runtime.mjs";
import { verifySignupBot, sendResendConfirmation } from "./integrations.mjs";
import { runSuppressionBatch } from "./suppression-batch.mjs";
export const PRIVATE_SCHEMA = `CREATE TABLE IF NOT EXISTS editorial_v2_subscriber (
 subscriber_id TEXT PRIMARY KEY CHECK(length(subscriber_id)=64), email_ciphertext TEXT NOT NULL CHECK(email_ciphertext LIKE 'v2:%'), state TEXT NOT NULL CHECK(state IN ('pending','confirmed','unsubscribed')),
 confirm_hash TEXT UNIQUE NOT NULL, unsubscribe_hash TEXT UNIQUE,
 consent_version TEXT NOT NULL, source TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 confirmed_at INTEGER, unsubscribed_at INTEGER, delivery_state TEXT NOT NULL DEFAULT 'unknown' CHECK(delivery_state IN ('unknown','accepted'))
 );
CREATE TABLE IF NOT EXISTS editorial_v2_confirmation_history (
 unsubscribe_hash TEXT PRIMARY KEY, subscriber_id TEXT NOT NULL, created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL, consent_version TEXT NOT NULL, source TEXT NOT NULL, delivery_state TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS editorial_v2_preserve_cancellation
BEFORE UPDATE OF unsubscribe_hash ON editorial_v2_subscriber
WHEN OLD.unsubscribe_hash IS NOT NULL AND OLD.unsubscribe_hash IS NOT NEW.unsubscribe_hash
BEGIN
 INSERT INTO editorial_v2_confirmation_history(unsubscribe_hash,subscriber_id,created_at,expires_at,consent_version,source,delivery_state)
 VALUES(OLD.unsubscribe_hash,OLD.subscriber_id,OLD.created_at,OLD.expires_at,OLD.consent_version,OLD.source,OLD.delivery_state);
END;
CREATE TABLE IF NOT EXISTS editorial_v2_consent_event (
 confirm_hash TEXT NOT NULL, event TEXT NOT NULL CHECK(event IN ('requested','confirmed','suppressed')),
 consent_version TEXT NOT NULL, source TEXT NOT NULL, event_at INTEGER NOT NULL,
 PRIMARY KEY(confirm_hash,event)
);
CREATE TABLE IF NOT EXISTS editorial_v2_suppression_outbox (
 confirm_hash TEXT NOT NULL, provider TEXT NOT NULL CHECK(provider IN ('mailchimp','resend','beehiiv')),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','synced','needs_review')),
 created_at INTEGER NOT NULL, PRIMARY KEY(confirm_hash,provider)
);
CREATE TRIGGER IF NOT EXISTS editorial_v2_consent_requested
AFTER INSERT ON editorial_v2_subscriber
BEGIN
 INSERT INTO editorial_v2_consent_event VALUES(NEW.confirm_hash,'requested',NEW.consent_version,NEW.source,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_v2_consent_renewed
AFTER UPDATE OF confirm_hash ON editorial_v2_subscriber
WHEN OLD.confirm_hash IS NOT NEW.confirm_hash
BEGIN
 INSERT INTO editorial_v2_consent_event VALUES(NEW.confirm_hash,'requested',NEW.consent_version,NEW.source,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_v2_consent_confirmed
AFTER UPDATE OF state ON editorial_v2_subscriber
WHEN OLD.state='pending' AND NEW.state='confirmed'
BEGIN
 INSERT INTO editorial_v2_consent_event VALUES(NEW.confirm_hash,'confirmed',NEW.consent_version,NEW.source,NEW.confirmed_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_v2_consent_suppressed
AFTER UPDATE OF state ON editorial_v2_subscriber
WHEN OLD.state IN ('pending','confirmed') AND NEW.state='unsubscribed'
BEGIN
 INSERT INTO editorial_v2_consent_event VALUES(NEW.confirm_hash,'suppressed',NEW.consent_version,NEW.source,NEW.unsubscribed_at);
 INSERT INTO editorial_v2_suppression_outbox(confirm_hash,provider,created_at) VALUES
 (NEW.confirm_hash,'mailchimp',NEW.unsubscribed_at),
 (NEW.confirm_hash,'resend',NEW.unsubscribed_at),
 (NEW.confirm_hash,'beehiiv',NEW.unsubscribed_at);
END;
CREATE TABLE IF NOT EXISTS editorial_v2_storage_guard (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), subscriber_id TEXT NOT NULL CHECK(length(subscriber_id)=64), email_ciphertext TEXT NOT NULL CHECK(email_ciphertext LIKE 'v2:%')
);`;
const origin = "https://www.jussco.company";
const hash = async (token) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
const tokenValid = (t) => typeof t === "string" && /^[a-f0-9]{64}$/.test(t);
// Provision exactly one sentinel with the trusted, stable deployment keys.
// The verifier never initializes or replaces it automatically.
export const STORAGE_SENTINEL = "storage-check@example.invalid";

async function verifiedPrivacy(env) {
  const keys = {
    identityKey: env.AUDIENCE_IDENTITY_KEY,
    encryptionKey: env.AUDIENCE_ENCRYPTION_KEY,
  };
  if (env.PRIVATE_STORAGE_READY !== "true" || !env.DB || !privacyConfigured(keys)) return null;
  try {
    const legacy = await env.DB.prepare(
      "SELECT (SELECT COUNT(*) FROM editorial_subscriber)+(SELECT COUNT(*) FROM editorial_confirmation_history) AS n",
    )
      .bind()
      .all();
    if (legacy.success !== true || legacy.results?.length !== 1 || legacy.results[0].n !== 0)
      return null;
    const check = await env.DB.prepare(
      "SELECT subscriber_id,email_ciphertext FROM editorial_v2_storage_guard WHERE singleton=1",
    )
      .bind()
      .all();
    if (check.success !== true || check.results?.length !== 1) return null;
    const privacy = createSubscriberPrivacy(keys);
    const row = check.results[0];
    const address = await privacy.open({ id: row.subscriber_id, ciphertext: row.email_ciphertext });
    return address === STORAGE_SENTINEL ? privacy : null;
  } catch {
    return null;
  }
}
export async function createPrivateRuntime(env, http = fetch) {
  const privacy = await verifiedPrivacy(env);
  const legacy = createLegacyRuntime({ ...env, CAPTURE_LIVE: "false" }, http);
  const changed = async (sql, ...params) => {
    const r = await env.DB.prepare(sql)
      .bind(...params)
      .all();
    if (
      r.success !== true ||
      !Array.isArray(r.results) ||
      r.results.length > 1 ||
      r.results.some((row) => row.claimed !== 1)
    )
      throw Error("unverified_database_write");
    return r.results.length === 1;
  };
  return {
    ready:
      env.CAPTURE_LIVE === "true" &&
      !!privacy &&
      !!env.DB &&
      /^0x[A-Za-z0-9_-]{12,100}$/.test(env.TURNSTILE_SITE_KEY ?? "") &&
      !!env.TURNSTILE_SECRET &&
      !!env.RESEND_API_KEY &&
      /^[-a-z0-9.]+@jussco\.company$/i.test(env.CONFIRMATION_FROM ?? ""),
    turnstileSiteKey: env.TURNSTILE_SITE_KEY,
    verifyBot: (token) =>
      verifySignupBot(
        token,
        { secret: env.TURNSTILE_SECRET, hostname: "www.jussco.company" },
        http,
      ),
    async createPending(x) {
      if (!privacy || env.CAPTURE_LIVE !== "true") throw Error("subscriber_privacy_unavailable");
      const sealed = await privacy.seal(x.email);
      const result = await env.DB.prepare(
        "INSERT INTO editorial_v2_subscriber(subscriber_id,email_ciphertext,state,confirm_hash,unsubscribe_hash,consent_version,source,created_at,expires_at) VALUES (?,?,'pending',?,?,?,?,?,?) ON CONFLICT(subscriber_id) DO UPDATE SET email_ciphertext=excluded.email_ciphertext,confirm_hash=excluded.confirm_hash,unsubscribe_hash=excluded.unsubscribe_hash,consent_version=excluded.consent_version,source=excluded.source,created_at=excluded.created_at,expires_at=excluded.expires_at,delivery_state='unknown' WHERE editorial_v2_subscriber.state='pending' AND editorial_v2_subscriber.expires_at<=excluded.created_at RETURNING 1 AS claimed",
      )
        .bind(
          sealed.id,
          sealed.ciphertext,
          x.tokenHash,
          x.unsubscribeHash,
          x.consentVersion,
          x.source,
          x.createdAt,
          x.expiresAt,
        )
        .all();
      if (
        result.success !== true ||
        !Array.isArray(result.results) ||
        result.results.length > 1 ||
        result.results.some((row) => row.claimed !== 1)
      )
        throw Error("unverified_database_claim");
      return result.results.length === 1;
    },
    async sendConfirmation(message) {
      if (!privacy || env.CAPTURE_LIVE !== "true") throw Error("subscriber_privacy_unavailable");
      const id = await privacy.identity(message.email);
      const receipt = await sendResendConfirmation(
        message,
        { apiKey: env.RESEND_API_KEY, from: env.CONFIRMATION_FROM },
        http,
      );
      await changed(
        "UPDATE editorial_v2_subscriber SET delivery_state='accepted' WHERE subscriber_id=? AND confirm_hash=? RETURNING 1 AS claimed",
        id,
        await hash(message.token),
      );
      return receipt;
    },
    async confirm(token) {
      if (!tokenValid(token)) return false;
      const matched = await changed(
        "UPDATE editorial_v2_subscriber SET state='confirmed',confirmed_at=? WHERE confirm_hash=? AND state='pending' AND expires_at>? RETURNING 1 AS claimed",
        Date.now(),
        await hash(token),
        Date.now(),
      );
      return matched || legacy.confirm(token);
    },
    async unsubscribe(token) {
      if (!tokenValid(token)) return false;
      const matched = await changed(
        "UPDATE editorial_v2_subscriber SET state='unsubscribed',unsubscribed_at=? WHERE state IN ('pending','confirmed') AND (unsubscribe_hash=? OR subscriber_id IN (SELECT subscriber_id FROM editorial_v2_confirmation_history WHERE unsubscribe_hash=?)) RETURNING 1 AS claimed",
        Date.now(),
        await hash(token),
        await hash(token),
      );
      return matched || legacy.unsubscribe(token);
    },
  };
}
export default {
  async scheduled(_event, env) {
    if (env.SUPPRESSION_LIVE !== "true") return;
    const result = await runSuppressionBatch({ env, privacy: await verifiedPrivacy(env) });
    if (result.state === "blocked" || result.needsReview > 0 || result.unconfigured > 0)
      throw Error("editorial_suppression_requires_review");
  },
  async fetch(request, env) {
    const deps = await createPrivateRuntime(env);
    const path = new URL(request.url).pathname;
    if (path === "/healthz" && request.method === "GET")
      return Response.json(
        {
          service: "jussco-audience",
          status: "staged",
          capture: deps.ready ? "configured" : "disabled",
        },
        { headers: { "cache-control": "no-store" } },
      );
    return handleAudience(request, deps, { origin });
  },
};
