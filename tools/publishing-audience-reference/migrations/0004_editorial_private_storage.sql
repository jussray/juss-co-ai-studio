CREATE TABLE IF NOT EXISTS editorial_v2_subscriber (
 subscriber_id TEXT PRIMARY KEY CHECK(length(subscriber_id)=64), email_ciphertext TEXT NOT NULL CHECK(email_ciphertext LIKE 'v2:%'), state TEXT NOT NULL CHECK(state IN ('pending','confirmed','unsubscribed')),
 confirm_hash TEXT UNIQUE NOT NULL, unsubscribe_hash TEXT UNIQUE,
 consent_version TEXT NOT NULL, source TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 confirmed_at INTEGER, unsubscribed_at INTEGER, delivery_state TEXT NOT NULL DEFAULT 'unknown' CHECK(delivery_state IN ('unknown','accepted'))
 );
CREATE TABLE IF NOT EXISTS editorial_v2_confirmation_history (
 unsubscribe_hash TEXT PRIMARY KEY, subscriber_id TEXT NOT NULL, created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL, consent_version TEXT NOT NULL, source TEXT NOT NULL, delivery_state TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS editorial_v2_preserve_cancellation
BEFORE UPDATE OF unsubscribe_hash ON editorial_v2_subscriber
WHEN OLD.unsubscribe_hash IS NOT NULL AND OLD.unsubscribe_hash IS NOT NEW.unsubscribe_hash
BEGIN
 INSERT INTO editorial_v2_confirmation_history(unsubscribe_hash,subscriber_id,created_at,expires_at,consent_version,source,delivery_state)
 VALUES(OLD.unsubscribe_hash,OLD.subscriber_id,OLD.created_at,OLD.expires_at,OLD.consent_version,OLD.source,OLD.delivery_state);
END;
CREATE TABLE IF NOT EXISTS editorial_v2_consent_event (
 confirm_hash TEXT NOT NULL, event TEXT NOT NULL CHECK(event IN ('requested','confirmed','suppressed')),
 consent_version TEXT NOT NULL, source TEXT NOT NULL, event_at INTEGER NOT NULL,
 PRIMARY KEY(confirm_hash,event)
);
CREATE TABLE IF NOT EXISTS editorial_v2_suppression_outbox (
 confirm_hash TEXT NOT NULL, provider TEXT NOT NULL CHECK(provider IN ('mailchimp','resend','beehiiv')),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','synced','needs_review')),
 created_at INTEGER NOT NULL, PRIMARY KEY(confirm_hash,provider)
);
CREATE TRIGGER IF NOT EXISTS editorial_v2_consent_requested
AFTER INSERT ON editorial_v2_subscriber
BEGIN
 INSERT INTO editorial_v2_consent_event VALUES(NEW.confirm_hash,'requested',NEW.consent_version,NEW.source,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_v2_consent_renewed
AFTER UPDATE OF confirm_hash ON editorial_v2_subscriber
WHEN OLD.confirm_hash IS NOT NEW.confirm_hash
BEGIN
 INSERT INTO editorial_v2_consent_event VALUES(NEW.confirm_hash,'requested',NEW.consent_version,NEW.source,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_v2_consent_confirmed
AFTER UPDATE OF state ON editorial_v2_subscriber
WHEN OLD.state='pending' AND NEW.state='confirmed'
BEGIN
 INSERT INTO editorial_v2_consent_event VALUES(NEW.confirm_hash,'confirmed',NEW.consent_version,NEW.source,NEW.confirmed_at);
END;
CREATE TRIGGER IF NOT EXISTS editorial_v2_consent_suppressed
AFTER UPDATE OF state ON editorial_v2_subscriber
WHEN OLD.state IN ('pending','confirmed') AND NEW.state='unsubscribed'
BEGIN
 INSERT INTO editorial_v2_consent_event VALUES(NEW.confirm_hash,'suppressed',NEW.consent_version,NEW.source,NEW.unsubscribed_at);
 INSERT INTO editorial_v2_suppression_outbox(confirm_hash,provider,created_at) VALUES
 (NEW.confirm_hash,'mailchimp',NEW.unsubscribed_at),
 (NEW.confirm_hash,'resend',NEW.unsubscribed_at),
 (NEW.confirm_hash,'beehiiv',NEW.unsubscribed_at);
END;
CREATE TABLE IF NOT EXISTS editorial_v2_storage_guard (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), subscriber_id TEXT NOT NULL CHECK(length(subscriber_id)=64), email_ciphertext TEXT NOT NULL CHECK(email_ciphertext LIKE 'v2:%')
);
