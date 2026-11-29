import { processSuppression } from "./suppression.mjs";
import { createSuppressionAdapter } from "./suppression-adapters.mjs";

const batchSize = 2;
const hash = /^[a-f0-9]{64}$/;

export async function runSuppressionBatch({ env, privacy, http = fetch }) {
  const result = { state: "disabled", synced: 0, blocked: 0, needsReview: 0, unconfigured: 0 };
  if (env.SUPPRESSION_LIVE !== "true") return result;
  if (!env.DB || typeof privacy?.open !== "function") {
    return { ...result, state: "blocked" };
  }
  result.state = "processed";
  const providers = [
    {
      provider: "mailchimp",
      scopeId: env.EDITORIAL_MAILCHIMP_LIST_ID,
      apiKey: env.MAILCHIMP_API_KEY,
      server: env.EDITORIAL_MAILCHIMP_SERVER,
    },
    {
      provider: "resend",
      scopeId: env.EDITORIAL_RESEND_TOPIC_ID,
      apiKey: env.RESEND_API_KEY,
    },
    {
      provider: "beehiiv",
      scopeId: env.EDITORIAL_BEEHIIV_PUBLICATION_ID,
      apiKey: env.BEEHIIV_API_KEY,
    },
  ];
  for (const config of providers) {
    let adapter;
    try {
      adapter = createSuppressionAdapter({ ...config, http });
    } catch {
      result.unconfigured++;
      continue;
    }
    try {
      const found = await env.DB.prepare(
        "SELECT o.confirm_hash FROM editorial_v2_suppression_outbox o JOIN editorial_v2_subscriber s ON s.confirm_hash=o.confirm_hash JOIN editorial_v2_provider_contact m ON m.subscriber_id=s.subscriber_id AND m.provider=o.provider WHERE o.state='pending' AND o.provider=? AND s.state='unsubscribed' AND m.scope_id=? ORDER BY o.created_at,o.confirm_hash LIMIT ?",
      )
        .bind(config.provider, config.scopeId, batchSize)
        .all();
      if (
        found.success !== true ||
        !Array.isArray(found.results) ||
        found.results.length > batchSize ||
        found.results.some((row) => !hash.test(row.confirm_hash))
      ) {
        result.needsReview++;
        continue;
      }
      for (const row of found.results) {
        const receipt = await processSuppression({
          db: env.DB,
          privacy,
          provider: config.provider,
          confirmHash: row.confirm_hash,
          scopeId: config.scopeId,
          adapter,
        });
        if (receipt.state === "synced") result.synced++;
        else if (receipt.state === "blocked") result.blocked++;
        else result.needsReview++;
      }
    } catch {
      result.needsReview++;
    }
  }
  return result;
}
