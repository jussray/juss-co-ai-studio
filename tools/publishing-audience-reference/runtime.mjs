import { handleAudience } from "./capture.mjs";
import { verifySignupBot, sendResendConfirmation } from "./integrations.mjs";
export const SCHEMA = `CREATE TABLE IF NOT EXISTS editorial_subscriber (
 email TEXT PRIMARY KEY, state TEXT NOT NULL CHECK(state IN ('pending','confirmed','unsubscribed')),
 confirm_hash TEXT UNIQUE NOT NULL, unsubscribe_hash TEXT UNIQUE,
 consent_version TEXT NOT NULL, source TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 confirmed_at INTEGER, unsubscribed_at INTEGER, delivery_state TEXT NOT NULL DEFAULT 'unknown' CHECK(delivery_state IN ('unknown','accepted'))
);`;
const origin = "https://www.jussco.company";
const hash = async (token) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
const tokenValid = (t) => typeof t === "string" && /^[a-f0-9]{64}$/.test(t);
export function createRuntime(env, http = fetch) {
  const changed = async (sql, ...params) => {
    const r = await env.DB.prepare(sql)
      .bind(...params)
      .run();
    if (r.success !== true || !Number.isSafeInteger(r.meta?.changes))
      throw Error("unverified_database_write");
    return r.meta.changes === 1;
  };
  return {
    ready:
      env.CAPTURE_LIVE === "true" &&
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
    createPending: (x) =>
      changed(
        "INSERT INTO editorial_subscriber(email,state,confirm_hash,unsubscribe_hash,consent_version,source,created_at,expires_at) VALUES (?,'pending',?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
        x.email,
        x.tokenHash,
        x.unsubscribeHash,
        x.consentVersion,
        x.source,
        x.createdAt,
        x.expiresAt,
      ),
    async sendConfirmation(message) {
      const receipt = await sendResendConfirmation(
        message,
        { apiKey: env.RESEND_API_KEY, from: env.CONFIRMATION_FROM },
        http,
      );
      await changed(
        "UPDATE editorial_subscriber SET delivery_state='accepted' WHERE email=? AND confirm_hash=?",
        message.email,
        await hash(message.token),
      );
      return receipt;
    },
    async confirm(token) {
      if (!tokenValid(token)) return false;
      return changed(
        "UPDATE editorial_subscriber SET state='confirmed',confirmed_at=? WHERE confirm_hash=? AND state='pending' AND expires_at>?",
        Date.now(),
        await hash(token),
        Date.now(),
      );
    },
    async unsubscribe(token) {
      if (!tokenValid(token)) return false;
      return changed(
        "UPDATE editorial_subscriber SET state='unsubscribed',unsubscribed_at=? WHERE unsubscribe_hash=? AND state IN ('pending','confirmed')",
        Date.now(),
        await hash(token),
      );
    },
  };
}
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/healthz" && request.method === "GET")
      return Response.json(
        {
          service: "jussco-audience",
          status: "staged",
          capture: env.CAPTURE_LIVE === "true" ? "configured" : "disabled",
        },
        { headers: { "cache-control": "no-store" } },
      );
    return handleAudience(request, createRuntime(env), { origin });
  },
};
