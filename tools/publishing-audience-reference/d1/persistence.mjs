// D1-compatible persistence primitives; no provider or network side effects.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS audience_delivery (
 campaign TEXT NOT NULL, subscriber TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'claimed' CHECK(state IN ('claimed','accepted','needs_review','blocked','rejected')),
 reserved_at INTEGER, PRIMARY KEY(campaign,subscriber)
);
CREATE INDEX IF NOT EXISTS audience_delivery_frequency ON audience_delivery(subscriber,reserved_at,state);
CREATE TABLE IF NOT EXISTS publishing_approval (
 id TEXT PRIMARY KEY, state TEXT NOT NULL DEFAULT 'approved' CHECK(state IN ('approved','publishing','published','failed')),
 expires_at INTEGER NOT NULL, note TEXT
);`;
export const RESERVE = `UPDATE audience_delivery SET reserved_at=CAST(?1 AS INTEGER)
 WHERE campaign=?2 AND subscriber=?3 AND state='claimed' AND reserved_at IS NULL
 AND (SELECT count(*) FROM audience_delivery WHERE subscriber=?3 AND reserved_at IS NOT NULL
 AND (state IN ('claimed','needs_review') OR (state='accepted' AND reserved_at>=CAST(?4 AS INTEGER)))) < CAST(?5 AS INTEGER)`;
export const CLAIM_APPROVAL = `UPDATE publishing_approval SET state='publishing' WHERE id=?1 AND state='approved' AND expires_at>CAST(?2 AS INTEGER)`;
export class D1Persistence {
  constructor(db) {
    this.db = db;
  }
  async claimDelivery(campaign, subscriber) {
    return this.changed(
      "INSERT INTO audience_delivery(campaign,subscriber) VALUES(?1,?2) ON CONFLICT DO NOTHING",
      campaign,
      subscriber,
    );
  }
  async reserveFrequency(campaign, subscriber, now, windowMs, max) {
    if (![now, windowMs, max].every(Number.isSafeInteger) || now < 0 || windowMs < 1 || max < 1)
      throw Error("invalid_frequency");
    return this.changed(RESERVE, now, campaign, subscriber, now - windowMs, max);
  }
  async claimApproval(id, now) {
    if (!Number.isSafeInteger(now) || now < 0) throw Error("invalid_clock");
    return this.changed(CLAIM_APPROVAL, id, now);
  }
  async changed(sql, ...args) {
    const result = await this.db
      .prepare(sql)
      .bind(...args)
      .run();
    if (result.success !== true || !Number.isSafeInteger(result.meta?.changes))
      throw Error("database_write_unverified");
    return result.meta.changes === 1;
  }
}
