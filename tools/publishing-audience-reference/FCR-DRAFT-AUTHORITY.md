# FCR authority boundary — The Edit

The existing FCR social-publication approval store is not a newsletter-draft authorization.
A separate authenticated FCR action must bind the exact provider request digest, provider, target
audience segment or publication, expiry and the action editorial-draft-create. Do not reuse a
social publication approval ID or let the provider adapter issue its own approval.

The existing D1 draft gate claims a single-use record and does not send campaigns. A future
authenticated FCR integration must create the record with replay protection and explicit
founder authorization, and must expose revocation and reconciliation. No caller-provided
approval flags, subscriber export, or unverified campaign sends are permitted.

Resend's draft adapter uses a create-only broadcast request followed by a GET readback.
Only matching draft state, content, sender and segment are accepted. Unknown outcomes
remain in needs_review. Mailchimp and Beehiiv execution adapters are not yet implemented.
