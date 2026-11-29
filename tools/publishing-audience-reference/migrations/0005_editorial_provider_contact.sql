CREATE TABLE IF NOT EXISTS editorial_v2_provider_contact (
 subscriber_id TEXT NOT NULL REFERENCES editorial_v2_subscriber(subscriber_id),
 provider TEXT NOT NULL CHECK(provider IN ('mailchimp','resend','beehiiv')),
 scope_id TEXT NOT NULL, contact_id TEXT NOT NULL,
 PRIMARY KEY(subscriber_id,provider,scope_id),
 UNIQUE(provider,scope_id,contact_id)
);
