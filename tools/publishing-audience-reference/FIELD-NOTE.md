# Juss & Co. AI Field Note

Source-level integration candidate. The intended frontend is notes.jussco.company; no verified frontend origin or live route is established by this change.

## Authority and routing

AI Studio prepares reviewed public-source notes; The Edit owns provider draft execution; FCR owns interactive approval. The Worker wrapper delegates existing audience fetch and scheduled behavior. Only the exact HTTPS Notes sync path is eligible for synchronization; do not bind the whole Notes hostname to this Worker. The production template preserves the existing audience route and defaults FIELD_NOTE_SYNC_ENABLED to false in both environments.

## Review and sync contract

Use prepareFieldNoteReview in an authenticated founder review surface with server-owned provider configuration. The exact draft digest must be approved through the actual FCR decision creation path, then the existing interactive issuer can issue a signed grant. The review helper itself does not authorize or store decisions. The FCR reference issuer under test-fixtures is test-only, pinned to FCR commit 7f72e4c63987c28a5e75d4322c440b66138a44ee, blob 7147a32bba9415b09ad5133df938f2fa6d42c7c5. The copied fixture has been reformatted to comply with Studio's Prettier rules; its current blob is e25803b792afc1858b20bc4401e5dc7bbdcad67f.

The Lovable server-side client must POST to https://notes.jussco.company/api/field-note/sync with JSON containing exactly note (title, text, source with repo, sha, observedAt), approvalId and grant (payload, signature). Use Content-Type: application/json and Authorization: Bearer followed by the dedicated sync token. Browser Origin headers are rejected; do not place credentials or grants in client-side storage. No publish/send API is implemented.

The handler verifies public repository visibility and the commit SHA, not the truth of the note's prose. It reuses the approval store and topic-bound Resend draft transport. Uncertain provider results require reconciliation, never automatic repeat.

## Configuration

Keep FIELD_NOTE_SYNC_ENABLED=false. The runtime requires server-owned FIELD_NOTE_ALLOWED_REPOS (comma-separated approved public repository names), FIELD_NOTE_SYNC_TOKEN (independent random 256-bit secret encoded as 64 lowercase hex characters), FCR_EDITORIAL_PUBLIC_KEY (trusted raw Ed25519 public key encoded as unpadded base64url), EDITORIAL_RESEND_TOPIC_ID, EDITORIAL_RESEND_TEMPLATE_ID, EDITORIAL_RESEND_SEGMENT_ID, EDITORIAL_RESEND_FROM, RESEND_API_KEY, and existing DB with editorial_draft_approval schema. Verify provider configuration and actual database migrations before use. FCR signing key must remain with FCR. LAB_ADMIN_TOKEN is separately used by AI Studio Lab; do not repurpose or rotate it for Field Note. Never commit secret values.

## Release gates

1. Exact-head CI and independent founder review.
2. Confirm the actual Lovable project and frontend origin, secure server client and separate token provisioning.
3. Verify the actual FCR decision creation and issuer runtime, signing/public key correspondence, approval database migration, and verified inert provider template.
4. Verify DNS and exact route precedence, configure only the API route with appropriate rate limits; preserve public frontend and private access protection. Do not activate capture or change audience/suppression bindings.
5. Bundle and deploy the disabled candidate through the existing authorized release process; verify existing audience behavior, unauthorized/disabled response, frontend and API isolation. Activation requires separate approval and real signed-grant/readback/replay evidence.
6. Roll back by disabling Field Note sync while preserving audience records, keys, cancellation and suppression behavior; do not reset any database.

Local candidate: 47 synthetic tests passed with Node v22.16.0, using SQLite and simulated public GitHub and provider calls. Full repository CI, provider connectivity, authenticated founder review, real Lovable sync and production activation remain unverified.
