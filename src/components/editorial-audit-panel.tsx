import { useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getEditorialAudit,
  getLabHealth,
  retryItem,
  saveThresholds,
  getDistributionSuggestions,
  preparePortfolioEditorial,
} from "@/lib/audit.functions";
import { decide, type EditorialSettings } from "@/lib/sauce-guard";

type Row = Awaited<ReturnType<typeof getEditorialAudit>>[number];
type Health = Awaited<ReturnType<typeof getLabHealth>>;

const GHOST_LABEL: Record<string, string> = {
  created: "Historical Ghost draft record",
  failed: "Historical Ghost failure",
  pending: "Historical Ghost pending record",
  unknown: "Historical Ghost outcome unclear — do not retry",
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
  const [suggestions, setSuggestions] = useState<Awaited<
    ReturnType<typeof getDistributionSuggestions>
  > | null>(null);
  const [batch, setBatch] = useState<Awaited<ReturnType<typeof preparePortfolioEditorial>> | null>(
    null,
  );
  const [batchPending, setBatchPending] = useState(false);
  const [batchError, setBatchError] = useState("");
  const prepareBatch = useServerFn(preparePortfolioEditorial);
  const suggest = useServerFn(getDistributionSuggestions);
  const retry = useServerFn(retryItem);
  const save = useServerFn(saveThresholds);

  const readEditorial = useServerFn(getEditorialAudit);
  const readHealth = useServerFn(getLabHealth);
  const [loadState, setLoadState] = useState<"locked" | "loading" | "loaded" | "error">("locked");
  const credentialRevision = useRef(0);
  const requestRevision = useRef(0);

  async function load(key: string, credential = credentialRevision.current) {
    if (!key || credential !== credentialRevision.current) return;
    const request = ++requestRevision.current;
    setLoadState("loading");
    try {
      const [r, h] = await Promise.all([
        readEditorial({ data: { token: key } }),
        readHealth({ data: { token: key } }),
      ]);
      if (request !== requestRevision.current) return;
      setRows(r);
      setHealth(h);
      setDraft((d) => d ?? h.settings);
      setLoadState("loaded");
    } catch {
      if (request !== requestRevision.current) return;
      setRows(null);
      setHealth(null);
      setDraft(null);
      setLoadState("error");
    }
  }

  async function runRetry(kind: "delivery" | "ghost", id: string, approval?: string) {
    const credential = credentialRevision.current;
    setStatus((s) => ({ ...s, [id]: "Retrying…" }));
    try {
      const res = await retry({ data: { token, kind, id, approval } });
      if (credential !== credentialRevision.current) return;
      const msg: Record<string, string> = {
        processed: "Processed",
        created: "Draft created",
        failed: "Still failing",
        unknown: "Outcome unclear — check Ghost",
        ignored: "Ignored",
        not_retryable: "Already handled or in progress",
      };
      setStatus((s) => ({ ...s, [id]: msg[res.status] ?? res.status }));
      await load(token, credential);
    } catch (e) {
      if (credential !== credentialRevision.current) return;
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
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {loadState === "loading"
              ? "Loading private audit…"
              : loadState === "error"
                ? "Audit unavailable. Check your admin key and try again."
                : "Enter your admin key to view private audit details."}
          </p>
        )}

        <label className="block text-sm">
          Admin key (required for private audit and editorial controls)
          <input
            type="password"
            value={token}
            onChange={(e) => {
              credentialRevision.current++;
              requestRevision.current++;
              setToken(e.target.value);
              setRows(null);
              setHealth(null);
              setDraft(null);
              setStatus({});
              setNote("");
              setLoadState("locked");
              setSuggestions(null);
              setBatch(null);
              setBatchError("");
            }}
            className="mt-1 w-full rounded-md border border-border bg-transparent px-3 py-2"
            autoComplete="off"
            maxLength={200}
            disabled={batchPending}
          />
        </label>

        <button
          type="button"
          className="rounded-md border border-border px-3 py-1"
          disabled={!token || loadState === "loading"}
          onClick={() => void load(token)}
        >
          {loadState === "loaded" ? "Refresh private audit" : "Load private audit"}
        </button>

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

      <div className="chat-panel min-h-0! mt-6 space-y-3">
        <h3 className="font-semibold">Portfolio editorial author</h3>
        <p className="text-sm">
          Collect source-linked activity notes from approved public repositories. A commit sample is
          not a story; verify a reader-facing change before drafting one. No automatic publication.
        </p>
        <button
          type="button"
          className="rounded-md border border-border px-3 py-1"
          disabled={!token || batchPending}
          onClick={async () => {
            setBatchPending(true);
            setBatch(null);
            setBatchError("");
            try {
              setBatch(await prepareBatch({ data: { token } }));
            } catch {
              setBatchError("Portfolio evidence unavailable. No batch completion confirmed.");
            } finally {
              setBatchPending(false);
            }
          }}
        >
          {batchPending ? "Checking approved public sources…" : "Collect public activity notes"}
        </button>
        <div aria-live="polite">
          {batchError && <p role="alert">{batchError}</p>}
          {batch && (
            <div className="space-y-3">
              <p className="text-sm">
                <a href={batch.author.githubUrl} target="_blank" rel="noreferrer">
                  {batch.author.name}
                </a>
                {" · "}
                {batch.status === "partial" ? "Partial sample" : "Approved sample checked"}
                {" · "}
                {batch.observedAt} (UTC)
              </p>
              <p className="text-sm">
                {batch.publicObserved} public repositories observed; {batch.candidates.length} new
                review candidates; {batch.notObserved.length} approved sources not observed.
              </p>
              <ul className="space-y-3">
                {batch.rows.map((row) => (
                  <li key={row.repo} className="text-sm">
                    <strong>{row.repo}</strong>
                    {" · "}
                    {row.status.replace(/_/g, " ")}
                    {row.status === "activity_sample" && (
                      <details className="mt-2">
                        <summary>{row.draft.title}</summary>
                        <p className="whitespace-pre-wrap">{row.draft.text}</p>
                        {row.sampleLimitReached && (
                          <p>Bounded five-commit sample; additional activity may exist.</p>
                        )}
                        {row.sources.map((url) => (
                          <div key={url}>
                            <a href={url} target="_blank" rel="noreferrer">
                              {url}
                            </a>
                          </div>
                        ))}
                      </details>
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-sm">
                Notes are not saved or published. Review and retain separately.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="chat-panel min-h-0! mt-6">
        <h3 className="font-semibold">Editorial decisions</h3>
        {rows === null ? (
          <p className="text-sm text-muted-foreground">Private audit records are locked.</p>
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

      <div className="chat-panel min-h-0! mt-6 space-y-3">
        <h3 className="font-semibold">Newsletter distribution /suggest</h3>
        <p className="text-sm">
          beehiiv replaces Ghost for Field Notes. Mailchimp remains the product email lane. Provider
          delivery is blocked until its separate receipt store is verified.
        </p>
        <button
          type="button"
          className="rounded-md border border-border px-3 py-1"
          disabled={!token}
          onClick={async () => {
            try {
              setSuggestions(await suggest({ data: { token } }));
            } catch {
              setSuggestions(null);
              setNote("Distribution recommendations unavailable");
            }
          }}
        >
          Run /suggest
        </button>
        {suggestions && (
          <ul className="space-y-2 text-sm">
            {suggestions.next.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </div>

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
                  const credential = credentialRevision.current;
                  await save({ data: { token, settings: draft } });
                  if (credential !== credentialRevision.current) return;
                  setNote("Saved — applies to new deliveries.");
                  await load(token, credential);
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
