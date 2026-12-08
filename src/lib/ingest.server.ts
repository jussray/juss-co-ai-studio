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
import { createGhostDraft } from "@/lib/ghost.server";
import { draftApprovalDigest, matchesDraftApproval } from "@/lib/editorial-approval";
import { readBoundedJson } from "@/lib/bounded-json";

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

/** Records an editorial decision; ingestion never sends content to Ghost. */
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
    const reviewable = check.decision === "passed" && canSubmitGhostDraft(repo);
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
        ghost_status: reviewable ? "failed" : "skipped",
        ghost_last_error: check.decision === "passed" ? "founder_review_required" : null,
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

async function currentlyPublic(repo: string) {
  if (!canSubmitGhostDraft(repo)) return false;
  try {
    const response = await fetch(
      `https://api.github.com/repos/jussray/${encodeURIComponent(repo)}`,
      {
        headers: { Accept: "application/vnd.github+json" },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    const value = (await readBoundedJson(response, 2097152)) as {
      full_name?: string;
      private?: boolean;
      archived?: boolean;
    };
    return (
      value.full_name?.toLowerCase() === `jussray/${repo}`.toLowerCase() &&
      value.private === false &&
      value.archived === false
    );
  } catch {
    return false;
  }
}

/** Read-only exact draft preview; caller must authenticate before calling. */
export async function previewGhostDraft(deliveryId: string) {
  const { data: row, error } = await supabaseAdmin
    .from("editorial_audit")
    .select("repo, commit_count, created_at, decision, ghost_status")
    .eq("delivery_id", deliveryId)
    .maybeSingle();
  if (error || !row || row.decision !== "passed" || row.ghost_status !== "failed") return null;
  const project = findEditorialProject(row.repo);
  if (!project || !(await currentlyPublic(row.repo))) return null;
  const draft = buildGossipGirlDraft(project, row.commit_count, row.created_at);
  if (checkGossipGirlDraft(draft, await loadSettings()).decision !== "passed") return null;
  return {
    title: draft.title,
    text: draft.text,
    approval: await draftApprovalDigest(deliveryId, draft),
  };
}

/** Exact reviewed content only; atomic claim prevents duplicate external drafts. */
export async function publishGhostDraft(deliveryId: string, approval?: string) {
  if (!approval || !/^[a-f0-9]{64}$/.test(approval)) return "founder_review_required";
  const { data: row } = await supabaseAdmin
    .from("editorial_audit")
    .update({ ghost_status: "pending" })
    .eq("delivery_id", deliveryId)
    .eq("decision", "passed")
    .eq("ghost_status", "failed")
    .select("repo, commit_count, ghost_attempts, created_at")
    .maybeSingle();
  if (!row) return "not_retryable";
  const project = findEditorialProject(row.repo);
  if (!project || !(await currentlyPublic(row.repo))) {
    await supabaseAdmin
      .from("editorial_audit")
      .update({ ghost_status: "skipped", ghost_last_error: "founder_review_required" })
      .eq("delivery_id", deliveryId)
      .eq("ghost_status", "pending");
    return "not_retryable";
  }
  const draft = buildGossipGirlDraft(project, row.commit_count, row.created_at);
  if (!(await matchesDraftApproval(deliveryId, draft, approval))) {
    await supabaseAdmin
      .from("editorial_audit")
      .update({ ghost_status: "failed", ghost_last_error: "founder_review_required" })
      .eq("delivery_id", deliveryId)
      .eq("ghost_status", "pending");
    return "founder_review_required";
  }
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
