/** Server-only ingestion + idempotent retries. Uses the admin client; never imported by browser code. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { projects } from "@/lib/content";
import {
  buildGossipGirlDraft,
  checkGossipGirlDraft,
  DEFAULT_SETTINGS,
  type EditorialSettings,
} from "@/lib/sauce-guard";
import { createGhostDraft } from "@/lib/ghost.server";

export async function loadSettings(): Promise<EditorialSettings> {
  const { data, error } = await supabaseAdmin
    .from("editorial_settings")
    .select("*")
    .eq("id", true)
    .maybeSingle();
  if (error) throw new Error("editorial_settings_unavailable");
  if (!data) return DEFAULT_SETTINGS;
  return {
    minReaderMentions: data.min_reader_mentions,
    maxInternalHits: data.max_internal_hits,
    maxUnverifiedHits: data.max_unverified_hits,
  };
}

/** Runs the editorial check and (once) the Ghost draft for a claimed delivery. Safe to re-run. */
export async function processDelivery(deliveryId: string, repo: string, commitCount: number) {
  const project = projects.find((p) => p.repo === repo);
  if (!project) {
    await supabaseAdmin
      .from("webhook_deliveries")
      .update({
        status: "ignored",
        last_error: "unknown_repo",
        processed_at: new Date().toISOString(),
      })
      .eq("delivery_id", deliveryId);
    return { status: "ignored" as const };
  }
  try {
    const draft = buildGossipGirlDraft(project, commitCount, new Date().toISOString());
    const check = checkGossipGirlDraft(draft, await loadSettings());
    const { counts } = check;
    // One audit row per delivery: a retry reuses the existing decision.
    await supabaseAdmin.from("editorial_audit").upsert(
      {
        delivery_id: deliveryId,
        repo,
        commit_count: commitCount,
        decision: check.decision,
        reasons: check.reasons,
        internal_hits: counts.internalHits,
        unverified_hits: counts.unverifiedHits,
        reader_mentions: counts.readerMentions,
        ghost_status: check.decision === "passed" ? "failed" : "skipped",
        ghost_last_error: check.decision === "passed" ? "not_attempted" : null,
      },
      { onConflict: "delivery_id", ignoreDuplicates: true },
    );
    await supabaseAdmin
      .from("webhook_deliveries")
      .update({ status: "processed", last_error: null, processed_at: new Date().toISOString() })
      .eq("delivery_id", deliveryId);
    const ghost = check.decision === "passed" ? await publishGhostDraft(deliveryId) : null;
    return { status: "processed" as const, decision: check.decision, ghost };
  } catch {
    await supabaseAdmin
      .from("webhook_deliveries")
      .update({ status: "failed", last_error: "processing_error" })
      .eq("delivery_id", deliveryId);
    return { status: "failed" as const };
  }
}

/** Claims the audit row (failed → pending) so two callers can never create two drafts. */
export async function publishGhostDraft(deliveryId: string) {
  const { data: row } = await supabaseAdmin
    .from("editorial_audit")
    .update({ ghost_status: "pending" })
    .eq("delivery_id", deliveryId)
    .eq("decision", "passed")
    .eq("ghost_status", "failed")
    .select("repo, commit_count, ghost_attempts, created_at")
    .maybeSingle();
  if (!row) return "not_retryable";
  const project = projects.find((p) => p.repo === row.repo);
  if (!project) return "not_retryable";
  const draft = buildGossipGirlDraft(project, row.commit_count, row.created_at);
  let check: ReturnType<typeof checkGossipGirlDraft>;
  try {
    check = checkGossipGirlDraft(draft, await loadSettings());
  } catch {
    await supabaseAdmin
      .from("editorial_audit")
      .update({ ghost_status: "failed", ghost_last_error: "editorial_settings_unavailable" })
      .eq("delivery_id", deliveryId)
      .eq("ghost_status", "pending");
    return "editorial_settings_unavailable";
  }
  const { error: auditError } = await supabaseAdmin
    .from("editorial_audit")
    .update({
      decision: check.decision,
      reasons: check.reasons,
      internal_hits: check.counts.internalHits,
      unverified_hits: check.counts.unverifiedHits,
      reader_mentions: check.counts.readerMentions,
      ...(check.decision === "withheld"
        ? { ghost_status: "skipped", ghost_last_error: "revalidation_withheld_on_retry" }
        : {}),
    })
    .eq("delivery_id", deliveryId)
    .eq("ghost_status", "pending");
  if (auditError) return "audit_unavailable";
  if (check.decision !== "passed") return "revalidation_withheld";
  const result = await createGhostDraft(draft.title, draft.html);
  // An unknown transport outcome may already have created a draft: never auto-retry it.
  const status = result.ok
    ? "created"
    : result.reason === "ghost_delivery_unknown"
      ? "unknown"
      : "failed";
  await supabaseAdmin
    .from("editorial_audit")
    .update({
      ghost_status: status,
      ghost_draft_created: result.ok,
      ghost_attempts: row.ghost_attempts + 1,
      ghost_last_error: result.ok ? null : result.reason,
    })
    .eq("delivery_id", deliveryId);
  return status;
}

/** Retries a failed delivery once at a time: the failed → processing claim is atomic. */
export async function retryDelivery(deliveryId: string) {
  const { data } = await supabaseAdmin
    .from("webhook_deliveries")
    .update({ status: "processing" })
    .eq("delivery_id", deliveryId)
    .eq("status", "failed")
    .select("repo, commit_count, attempts")
    .maybeSingle();
  if (!data?.repo) return { status: "not_retryable" as const };
  await supabaseAdmin
    .from("webhook_deliveries")
    .update({ attempts: data.attempts + 1 })
    .eq("delivery_id", deliveryId);
  return processDelivery(deliveryId, data.repo, data.commit_count);
}
