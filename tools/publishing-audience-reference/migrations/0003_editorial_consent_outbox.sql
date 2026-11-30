CREATE TABLE IF NOT EXISTS editorial_consent_event (
 confirm_hash TEXT NOT NULL, event TEXT NOT NULL CHECK(event IN ('requested','confirmed','suppressed')),
 consent_version TEXT NOT NULL, source TEXT NOT NULL, event_at INTEGER NOT NULL,
 PRIMARY KEY(confirm_hash,event)
);
CREATE TABLE IF NOT EXISTS editorial_suppression_outbox (
 confirm_hash TEXT NOT NULL, provider TEXT NOT NULL CHECK(provider IN ('mailchimp','resend','beehiiv')),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','synced','needs_review')),
 created_at INTEGER NOT NULL, PRIMARY KEY(confirm_hash,provider)
);
CREATE TRIGGER IF NOT EXISTS editorial_consent_requested
AFTER INSERT ON editorial_subscriber
BEGIN
 INSERT INTO editorial_consent_event VALUES(NEW.confirm_hash,'requested',NEW.consent_version,NEW.source,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_consent_renewed
AFTER UPDATE OF confirm_hash ON editorial_subscriber
WHEN OLD.confirm_hash IS NOT NEW.confirm_hash
BEGIN
 INSERT INTO editorial_consent_event VALUES(NEW.confirm_hash,'requested',NEW.consent_version,NEW.source,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_consent_confirmed
AFTER UPDATE OF state ON editorial_subscriber
WHEN OLD.state='pending' AND NEW.state='confirmed'
BEGIN
 INSERT INTO editorial_consent_event VALUES(NEW.confirm_hash,'confirmed',NEW.consent_version,NEW.source,NEW.confirmed_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_consent_suppressed
AFTER UPDATE OF state ON editorial_subscriber
WHEN OLD.state IN ('pending','confirmed') AND NEW.state='unsubscribed'
BEGIN
 INSERT INTO editorial_consent_event VALUES(NEW.confirm_hash,'suppressed',NEW.consent_version,NEW.source,NEW.unsubscribed_at);
 INSERT INTO editorial_suppression_outbox(confirm_hash,provider,created_at) VALUES
 (NEW.confirm_hash,'mailchimp',NEW.unsubscribed_at),
 (NEW.confirm_hash,'resend',NEW.unsubscribed_at),
 (NEW.confirm_hash,'beehiiv',NEW.unsubscribed_at);
END;
