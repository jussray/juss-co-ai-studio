/** Server-only ingestion + idempotent retries. Uses the admin client; never imported by browser code. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { projects } from "@/lib/content";
import { canSubmitGhostDraft, ECOSYSTEM_REPOS } from "@/lib/github-webhook";
import {
  buildGossipGirlDraft,
  checkGossipGirlDraft,
  DEFAULT_SETTINGS,
  type EditorialSettings,
} from "@/lib/sauce-guard";

function findEditorialProject(repo: string) {
  if (!(ECOSYSTEM_REPOS as readonly string[]).includes(repo)) return undefined;
  const project = projects.find((p) => p.repo === repo);
  if (project && canSubmitGhostDraft(repo)) return project;
  return {
    name: project?.name ?? repo,
    slug: project?.slug ?? repo.toLowerCase(),
    description: "A project in the Juss & Co public portfolio.",
    purpose: "Follow public development; product availability and readiness still need proof.",
  };
}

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

/** Records an editorial decision; ingestion never sends content to a newsletter provider. */
export async function processDelivery(deliveryId: string, repo: string, commitCount: number) {
  const project = findEditorialProject(repo);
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
    const { error: auditError } = await supabaseAdmin.from("editorial_audit").upsert(
      {
        delivery_id: deliveryId,
        repo,
        commit_count: commitCount,
        decision: check.decision,
        reasons: check.reasons,
        internal_hits: counts.internalHits,
        unverified_hits: counts.unverifiedHits,
        reader_mentions: counts.readerMentions,
        ghost_status: "skipped",
        ghost_last_error: null,
      },
      { onConflict: "delivery_id", ignoreDuplicates: true },
    );
    if (auditError) throw new Error("audit_unavailable");
    await supabaseAdmin
      .from("webhook_deliveries")
      .update({ status: "processed", last_error: null, processed_at: new Date().toISOString() })
      .eq("delivery_id", deliveryId);
    return { status: "processed" as const, decision: check.decision, ghost: null };
  } catch {
    await supabaseAdmin
      .from("webhook_deliveries")
      .update({ status: "failed", last_error: "processing_error" })
      .eq("delivery_id", deliveryId);
    return { status: "failed" as const };
  }
}

/** Legacy calls are retired. Historical audit records remain unchanged. */
export async function previewGhostDraft() {
  return null;
}

export async function publishGhostDraft() {
  return "ghost_retired" as const;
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
