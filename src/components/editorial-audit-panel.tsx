import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getEditorialAudit,
  getLabHealth,
  retryItem,
  saveThresholds,
  reviewGhostDraft,
} from "@/lib/audit.functions";
import { decide, type EditorialSettings } from "@/lib/sauce-guard";

type Row = Awaited<ReturnType<typeof getEditorialAudit>>[number];
type Health = Awaited<ReturnType<typeof getLabHealth>>;

const GHOST_LABEL: Record<string, string> = {
  created: "Ghost draft ready for review",
  failed: "Ghost draft not created yet",
  pending: "Creating Ghost draft…",
  unknown: "Ghost outcome unclear — check Ghost before retrying",
  skipped: "",
};

const FIELDS: { key: keyof EditorialSettings; label: string }[] = [
  { key: "minReaderMentions", label: "Min. reader mentions (you/your)" },
  { key: "maxInternalHits", label: "Max. internal-detail hits allowed" },
  { key: "maxUnverifiedHits", label: "Max. unverified-claim hits allowed" },
];

export function EditorialAuditPanel() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [draft, setDraft] = useState<EditorialSettings | null>(null);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<{
    id: string;
    title: string;
    text: string;
    approval: string;
  } | null>(null);
  const review = useServerFn(reviewGhostDraft);
  const retry = useServerFn(retryItem);
  const save = useServerFn(saveThresholds);

  const load = useCallback(async () => {
    const [r, h] = await Promise.all([
      getEditorialAudit().catch(() => []),
      getLabHealth().catch(() => null),
    ]);
    setRows(r);
    setHealth(h);
    if (h) setDraft((d) => d ?? h.settings);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function runRetry(kind: "delivery" | "ghost", id: string, approval?: string) {
    setStatus((s) => ({ ...s, [id]: "Retrying…" }));
    try {
      const res = await retry({ data: { token, kind, id, approval } });
      const msg: Record<string, string> = {
        processed: "Processed",
        created: "Draft created",
        failed: "Still failing",
        unknown: "Outcome unclear — check Ghost",
        ignored: "Ignored",
        not_retryable: "Already handled or in progress",
      };
      setStatus((s) => ({ ...s, [id]: msg[res.status] ?? res.status }));
      await load();
    } catch (e) {
      setStatus((s) => ({ ...s, [id]: e instanceof Error ? e.message : "Retry failed" }));
    }
  }

  const compare = useMemo(() => {
    if (!rows || !draft) return null;
    return rows.map((r) => ({
      r,
      next: decide(
        {
          internalHits: r.internal_hits,
          unverifiedHits: r.unverified_hits,
          readerMentions: r.reader_mentions,
        },
        draft,
      ).decision,
    }));
  }, [rows, draft]);
  const changed = compare?.filter((c) => c.next !== c.r.decision) ?? [];

  return (
    <section className="section" aria-labelledby="audit-title">
      <div className="eyebrow">Pipeline health</div>
      <h2 className="section-title" id="audit-title">
        Why drafts passed or were held back.
      </h2>
      <p className="intro-copy">
        Every GitHub update is checked for reader value, verified claims, and no internal details.
        Drafts are never published automatically.
      </p>

      <div className="chat-panel min-h-0! space-y-4">
        {health ? (
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Deliveries</dt>
              <dd className="text-xl">{health.total}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Duplicates blocked</dt>
              <dd className="text-xl">{health.duplicates}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Processing failures</dt>
              <dd className="text-xl">{health.failures}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Latest successful ingestion</dt>
              <dd>
                {health.latestSuccess
                  ? `${health.latestSuccess.repo} · ${new Date(health.latestSuccess.at).toLocaleString()}`
                  : "None yet"}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Loading health…</p>
        )}

        <label className="block text-sm">
          Admin key (needed for retries and saving thresholds)
          <input
            type="password"
            value={token}
            onChange={(e) => {
              setToken(e.target.value);
              setPreview(null);
            }}
            className="mt-1 w-full rounded-md border border-border bg-transparent px-3 py-2"
            autoComplete="off"
          />
        </label>

        {health && health.failed.length > 0 && (
          <div>
            <h3 className="font-semibold">Failed deliveries</h3>
            <ul className="space-y-2 text-sm">
              {health.failed.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-2">
                  {f.repo ?? "unknown"} · {f.attempts} attempt{f.attempts === 1 ? "" : "s"} ·{" "}
                  {(f.error ?? "").replace(/_/g, " ")}
                  <button
                    type="button"
                    className="rounded-md border border-border px-2 py-1"
                    onClick={() => runRetry("delivery", f.id)}
                    disabled={!token}
                  >
                    Retry delivery
                  </button>
                  {status[f.id] && <span className="text-muted-foreground">{status[f.id]}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="chat-panel min-h-0! mt-6">
        <h3 className="font-semibold">Editorial decisions</h3>
        {rows === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No decisions recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.id} className="text-sm">
                <strong>{r.decision === "passed" ? "Passed" : "Withheld"}</strong> · {r.repo} ·{" "}
                {r.commit_count} update{r.commit_count === 1 ? "" : "s"} ·{" "}
                {new Date(r.created_at).toLocaleString()}
                {GHOST_LABEL[r.ghost_status] && ` · ${GHOST_LABEL[r.ghost_status]}`}
                {r.ghost_status === "failed" && (
                  <>
                    {" "}
                    <button
                      type="button"
                      className="rounded-md border border-border px-2 py-1"
                      onClick={async () => {
                        setPreview(null);
                        try {
                          const result = await review({ data: { token, id: r.delivery_id } });
                          if (result) setPreview({ id: r.delivery_id, ...result });
                          else setStatus((s) => ({ ...s, [r.delivery_id]: "Review unavailable" }));
                        } catch {
                          setStatus((s) => ({ ...s, [r.delivery_id]: "Review unavailable" }));
                        }
                      }}
                      disabled={!token}
                    >
                      Review Ghost draft
                    </button>
                  </>
                )}
                {status[r.delivery_id] && (
                  <span className="text-muted-foreground"> · {status[r.delivery_id]}</span>
                )}
                <div className="text-muted-foreground">
                  {r.reasons.map((x) => x.replace(/_/g, " ")).join(", ")}
                  {r.ghost_last_error &&
                    r.ghost_status !== "created" &&
                    ` · last Ghost issue: ${r.ghost_last_error.replace(/_/g, " ")}`}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {preview && (
        <div className="chat-panel min-h-0! mt-6 space-y-3">
          <h3 className="font-semibold">{preview.title}</h3>
          <p className="whitespace-pre-wrap">{preview.text}</p>
          <p className="text-sm">
            Approve this exact text for a private Ghost draft only. This does not publish it.
          </p>
          <button
            type="button"
            className="rounded-md border border-border px-3 py-1"
            disabled={!token}
            onClick={() => {
              const selected = preview;
              setPreview(null);
              void runRetry("ghost", selected.id, selected.approval);
            }}
          >
            Approve exact Ghost draft
          </button>
          <button type="button" onClick={() => setPreview(null)}>
            Cancel review
          </button>
        </div>
      )}

      {draft && (
        <div className="chat-panel min-h-0! mt-6 space-y-3">
          <h3 className="font-semibold">Editorial check thresholds</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {FIELDS.map((f) => (
              <label key={f.key} className="text-sm">
                {f.label}
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={draft[f.key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      [f.key]: Math.max(0, Math.min(20, Number(e.target.value) || 0)),
                    })
                  }
                  className="mt-1 w-full rounded-md border border-border bg-transparent px-3 py-2"
                />
              </label>
            ))}
          </div>
          <p className="text-sm" data-testid="compare-summary">
            With these settings, {changed.length} of {rows?.length ?? 0} recent decision
            {rows?.length === 1 ? "" : "s"} would change.
          </p>
          {changed.length > 0 && (
            <ul className="text-sm text-muted-foreground">
              {changed.map(({ r, next }) => (
                <li key={r.id}>
                  {r.repo} · {new Date(r.created_at).toLocaleDateString()}: {r.decision} → {next}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="rounded-md border border-border px-3 py-1"
              disabled={!token}
              onClick={async () => {
                try {
                  await save({ data: { token, settings: draft } });
                  setNote("Saved — applies to new deliveries.");
                  await load();
                } catch (e) {
                  setNote(e instanceof Error ? e.message : "Could not save");
                }
              }}
            >
              Save thresholds
            </button>
            {health && (
              <button
                type="button"
                className="rounded-md border border-border px-3 py-1"
                onClick={() => setDraft(health.settings)}
              >
                Reset to saved
              </button>
            )}
            {note && <span className="text-sm text-muted-foreground">{note}</span>}
          </div>
        </div>
      )}
    </section>
  );
}
