CREATE TABLE IF NOT EXISTS editorial_subscriber (
 email TEXT PRIMARY KEY, state TEXT NOT NULL CHECK(state IN ('pending','confirmed','unsubscribed')),
 confirm_hash TEXT UNIQUE NOT NULL, unsubscribe_hash TEXT UNIQUE,
 consent_version TEXT NOT NULL, source TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 confirmed_at INTEGER, unsubscribed_at INTEGER, delivery_state TEXT NOT NULL DEFAULT 'unknown' CHECK(delivery_state IN ('unknown','accepted'))
 );
CREATE TABLE IF NOT EXISTS editorial_confirmation_history (
 unsubscribe_hash TEXT PRIMARY KEY, email TEXT NOT NULL, created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL, consent_version TEXT NOT NULL, source TEXT NOT NULL, delivery_state TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS editorial_preserve_cancellation
BEFORE UPDATE OF unsubscribe_hash ON editorial_subscriber
WHEN OLD.unsubscribe_hash IS NOT NULL AND OLD.unsubscribe_hash IS NOT NEW.unsubscribe_hash
BEGIN
 INSERT INTO editorial_confirmation_history(unsubscribe_hash,email,created_at,expires_at,consent_version,source,delivery_state)
 VALUES(OLD.unsubscribe_hash,OLD.email,OLD.created_at,OLD.expires_at,OLD.consent_version,OLD.source,OLD.delivery_state);
END;
