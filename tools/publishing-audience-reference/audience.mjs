import { DatabaseSync } from "node:sqlite";
export function openAudienceProof(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS delivery(campaign TEXT NOT NULL, subscriber TEXT NOT NULL, at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'claimed', reserved INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(campaign,subscriber));`);
  return {
    close: () => db.close(),
    claim: (campaign, subscriber, at) =>
      db
        .prepare("INSERT OR IGNORE INTO delivery(campaign,subscriber,at) VALUES(?,?,?)")
        .run(campaign, subscriber, at).changes === 1,
    reserve(campaign, subscriber, since, max) {
      if (!Number.isSafeInteger(max) || max < 1 || !Number.isSafeInteger(since))
        throw Error("invalid_frequency");
      db.exec("BEGIN IMMEDIATE");
      try {
        const count = db
          .prepare(
            "SELECT COUNT(*) n FROM delivery WHERE subscriber=? AND reserved=1 AND (state IN ('claimed','needs_review') OR (state='accepted' AND at>=?))",
          )
          .get(subscriber, since).n;
        const result =
          Number(count) < max &&
          db
            .prepare(
              "UPDATE delivery SET reserved=1 WHERE campaign=? AND subscriber=? AND state='claimed' AND reserved=0",
            )
            .run(campaign, subscriber).changes === 1;
        db.exec("COMMIT");
        return result;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
  };
}
