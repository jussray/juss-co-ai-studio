import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

const thresholds = z.object({
  minReaderMentions: z.number().int().min(0).max(20),
  maxInternalHits: z.number().int().min(0).max(20),
  maxUnverifiedHits: z.number().int().min(0).max(20),
});

const adminReadInput = z.object({ token: z.string().min(1).max(200) });

async function requireAdmin(token: string) {
  const expected = process.env["LAB_ADMIN_TOKEN"] ?? "";
  const enc = new TextEncoder();
  const [a, b] = await Promise.all(
    [token, expected].map((v) => crypto.subtle.digest("SHA-256", enc.encode(v))),
  );
  const x = new Uint8Array(a!),
    y = new Uint8Array(b!);
  let diff = expected.length ? 0 : 1;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  if (diff) throw new Error("Admin key not accepted");
}

/** Founder-only editorial records; never return draft text or webhook payloads. */
export const getEditorialAudit = createServerFn({ method: "POST" })
  .inputValidator((input) => adminReadInput.parse(input))
  .handler(async ({ data: { token } }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAdmin(token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("editorial_audit")
      .select(
        "id, delivery_id, repo, commit_count, decision, reasons, ghost_draft_created, ghost_status, ghost_attempts, ghost_last_error, internal_hits, unverified_hits, reader_mentions, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(25);
    if (error) throw new Error("Editorial evidence unavailable");
    return data ?? [];
  });

export const getLabHealth = createServerFn({ method: "POST" })
  .inputValidator((input) => adminReadInput.parse(input))
  .handler(async ({ data: { token } }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAdmin(token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadSettings } = await import("@/lib/ingest.server");
    const { data, error } = await supabaseAdmin
      .from("webhook_deliveries")
      .select(
        "delivery_id, repo, status, duplicate_count, attempts, last_error, received_at, processed_at",
      )
      .order("received_at", { ascending: false })
      .limit(500);
    if (error) throw new Error("Pipeline health unavailable");
    const rows = data ?? [];
    const latest = rows
      .filter((r) => r.status === "processed" && r.processed_at)
      .sort((a, b) => b.processed_at!.localeCompare(a.processed_at!))[0];
    return {
      total: rows.length,
      duplicates: rows.reduce((n, r) => n + r.duplicate_count, 0),
      failures: rows.filter((r) => r.status === "failed").length,
      processing: rows.filter((r) => r.status === "processing").length,
      latestSuccess: latest ? { repo: latest.repo, at: latest.processed_at! } : null,
      failed: rows
        .filter((r) => r.status === "failed")
        .slice(0, 20)
        .map((r) => ({
          id: r.delivery_id,
          repo: r.repo,
          attempts: r.attempts,
          error: r.last_error,
          at: r.received_at,
        })),
      settings: await loadSettings(),
    };
  });

export const retryItem = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: z.string().max(200),
        kind: z.enum(["delivery", "ghost"]),
        approval: z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .optional(),
        id: z.string().regex(/^[A-Za-z0-9-]{8,100}$/),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const m = await import("@/lib/ingest.server");
    if (data.kind === "delivery")
      return { status: (await m.retryDelivery(data.id)).status as string };
    return { status: await m.publishGhostDraft() };
  });

export const saveThresholds = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().max(200), settings: thresholds }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const s = data.settings;
    const { error } = await supabaseAdmin
      .from("editorial_settings")
      .update({
        min_reader_mentions: s.minReaderMentions,
        max_internal_hits: s.maxInternalHits,
        max_unverified_hits: s.maxUnverifiedHits,
        updated_at: new Date().toISOString(),
      })
      .eq("id", true);
    if (error) throw new Error("Could not save settings");
    return { ok: true };
  });

/** Founder-only inventory reconciliation; discovery is not editorial or deployment approval. */
export const getRepositoryAwareness = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        token: z.string().max(200),
        reportedTotal: z.number().int().nonnegative().max(100000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { readRepositoryAwareness } = await import("@/lib/repository-awareness");
    const { ECOSYSTEM_REPOS } = await import("@/lib/github-webhook");
    return readRepositoryAwareness(ECOSYSTEM_REPOS, fetch, data.reportedTotal);
  });

export const reviewGhostDraft = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({ token: z.string().max(200), id: z.string().regex(/^[A-Za-z0-9-]{8,100}$/) })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { previewGhostDraft } = await import("@/lib/ingest.server");
    return previewGhostDraft();
  });

/** Read-only founder recommendations; no provider submission or customer-data access. */
export const getDistributionSuggestions = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ token: z.string().max(200) }).parse(input))
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { beehiivConfiguration } = await import("@/lib/beehiiv.server");
    const { suggestDistribution } = await import("@/lib/distribution-suggest");
    const { data: rows, error } = await supabaseAdmin
      .from("editorial_audit")
      .select("decision")
      .order("created_at", { ascending: false })
      .limit(25);
    if (error || !rows) throw new Error("Editorial evidence unavailable");
    return suggestDistribution(
      {
        passed: rows.filter((row) => row.decision === "passed").length,
        withheld: rows.filter((row) => row.decision === "withheld").length,
      },
      beehiivConfiguration(),
    );
  });

/** Founder-only batch preparation; never publishes or persists an unapproved draft. */
export const preparePortfolioEditorial = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ token: z.string().max(200) }).parse(input))
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { runEditorialBatch } = await import("@/lib/editorial-batch");
    const { loadSettings } = await import("@/lib/ingest.server");
    return runEditorialBatch(fetch, Date.now(), undefined, await loadSettings());
  });
