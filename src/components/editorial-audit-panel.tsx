import { useEffect, useState } from "react";
import { getEditorialAudit } from "@/lib/audit.functions";

type Row = Awaited<ReturnType<typeof getEditorialAudit>>[number];

export function EditorialAuditPanel() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    getEditorialAudit()
      .then(setRows)
      .catch(() => setRows([]));
  }, []);
  return (
    <section className="section" aria-labelledby="audit-title">
      <div className="eyebrow">Editorial audit</div>
      <h2 className="section-title" id="audit-title">
        Why drafts passed or were held back.
      </h2>
      <p className="intro-copy">
        Every GitHub update is checked for reader value, verified claims, and no internal details.
        Drafts are never published automatically.
      </p>
      <div className="chat-panel">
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
                {r.ghost_draft_created && " · Ghost draft ready for review"}
                <div className="text-muted-foreground">
                  {r.reasons.map((x) => x.replace(/_/g, " ")).join(", ")}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
