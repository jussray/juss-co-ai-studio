CREATE TABLE IF NOT EXISTS editorial_draft_approval (
  id TEXT PRIMARY KEY,
  digest TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(provider IN ('mailchimp','resend','beehiiv')),
  expires_at INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('approved','creating','draft','needs_review','revoked')),
  provider_id TEXT
);
