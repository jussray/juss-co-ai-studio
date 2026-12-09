import { draftRequest } from "./drafts.mjs";

// Approval rows are written only by a separate authenticated approval authority.
export const DRAFT_SCHEMA = `CREATE TABLE IF NOT EXISTS editorial_draft_approval (
  id TEXT PRIMARY KEY,
  digest TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(provider IN ('mailchimp','resend','beehiiv')),
  expires_at INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('approved','creating','draft','needs_review','revoked')),
  provider_id TEXT
);`;

const digestPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[a-zA-Z0-9_-]{1,128}$/;
const validTime = (v) => Number.isSafeInteger(v) && v >= 0;
const validId = (v) => typeof v === "string" && idPattern.test(v);

async function hashRequest(provider, request) {
  const bytes = new TextEncoder().encode(JSON.stringify({ provider, request }));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function draftDigest(provider, edition, config) {
  return hashRequest(provider, draftRequest(provider, edition, config));
}

export function createDraftStore(db) {
  async function one(sql, ...args) {
    const result = await db
      .prepare(sql)
      .bind(...args)
      .all();
    if (
      result.success !== true ||
      !Array.isArray(result.results) ||
      result.results.length > 1 ||
      result.results.some((r) => r.claimed !== 1)
    ) {
      throw Error("unverified_draft_write");
    }
    return result.results.length === 1;
  }
  return {
    async claim(id, digest, provider, now) {
      if (!validId(id) || !digestPattern.test(digest) || !validTime(now)) return false;
      return one(
        "UPDATE editorial_draft_approval SET state='creating' WHERE id=? AND digest=? AND provider=? AND state='approved' AND expires_at>CAST(? AS INTEGER) RETURNING 1 AS claimed",
        id,
        digest,
        provider,
        now,
      );
    },
    async recordProviderId(id, providerId) {
      if (!validId(id) || !validId(providerId)) return false;
      return one(
        "UPDATE editorial_draft_approval SET provider_id=? WHERE id=? AND state='creating' AND provider_id IS NULL RETURNING 1 AS claimed",
        providerId,
        id,
      );
    },
    async settle(id, state, providerId) {
      if (!validId(id) || !["draft", "needs_review"].includes(state)) return false;
      if (state === "draft" && !validId(providerId)) return false;
      const retained = validId(providerId) ? providerId : null;
      return one(
        "UPDATE editorial_draft_approval SET state=?,provider_id=COALESCE(provider_id,?) WHERE id=? AND state='creating' AND (provider_id IS NULL OR ? IS NULL OR provider_id=?) RETURNING 1 AS claimed",
        state,
        retained,
        id,
        retained,
        retained,
      );
    },
  };
}

// The create dependency is server-owned and must implement draft creation only.
// No send endpoint, retry loop, or alternative provider is available here.
export async function executeApprovedDraft({
  approvalId,
  provider,
  edition,
  config,
  store,
  now,
  create,
}) {
  if (!validId(approvalId) || !validTime(now) || typeof create !== "function") {
    return { state: "blocked" };
  }
  let request;
  try {
    request = draftRequest(provider, edition, config);
    const digest = await hashRequest(provider, request);
    if (!(await store.claim(approvalId, digest, provider, now))) return { state: "blocked" };
  } catch {
    return { state: "needs_review" };
  }
  let receipt;
  let acceptedId;
  try {
    receipt = await create(request, async (providerId) => {
      if (!validId(providerId) || acceptedId) throw Error("invalid_provider_identity");
      acceptedId = providerId;
      if (!(await store.recordProviderId(approvalId, providerId)))
        throw Error("unverified_provider_identity_write");
    });
    if (
      receipt?.state !== "draft" ||
      !validId(receipt.id) ||
      (acceptedId && receipt.id !== acceptedId)
    )
      throw Error("unverified_draft");
    if (!(await store.settle(approvalId, "draft", receipt.id)))
      throw Error("unverified_settlement");
    return { state: "draft", providerId: receipt.id };
  } catch {
    // A failed settlement must not reopen the claim. Reconciliation is manual.
    try {
      await store.settle(approvalId, "needs_review", acceptedId ?? receipt?.id);
    } catch {
      return { state: "needs_review" };
    }
    return { state: "needs_review" };
  }
}
