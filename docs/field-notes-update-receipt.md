# Field Notes update ledger

## Increment and acceptance

- Scope: rewrite the three existing journal articles; reuse the existing JussPay catalog panel on projects and inquiry pages. No new payment, publication, or webhook system.
- Files: `src/lib/content.ts`, `src/routes/projects.index.tsx`, `src/routes/build-with-us.tsx`, `src/test/content.test.ts`, `AGENTS.md`, `roadmap.md`.
- Acceptance: preserve article URLs; strict title-and-body editorial checks pass; both pages display the existing read-only offer check and honest unavailable handling; regression tests and preview checks pass.

## Email audit

- Signup source requests confirmation with the current site origin as its return URL. Reset requests use `/reset-password`. Neither source inspection nor the available email history proves delivery or correct production redirect allowlists.
- Managed email tools report no custom sender domain and no events in the visible seven-day window beginning December 6, 2026. Older events are outside retention; inbox placement is not recorded.
- Newsletter subscriptions remain disabled in the page. Source ingestion records editorial decisions without sending to a newsletter provider. Ghost submission is retired; prior roadmap activation claims are stale.
- Personal inbox audit waits on provider selection and an authorized connection. No email messages have been read, sent, or rewritten.

## GitHub audit

- Connected GitHub reports main at `67c96eeef020cb3569d6303b039ca02fe755229b` in Cloudflare deployment run 62, attempt 2. Exact-main verification and rebuild passed; “Deploy dedicated Worker and verify release” failed. The step result alone does not establish the cause.
- Local starting head is `4752d93`; remote main contains newer work. Do not merge a stale local snapshot or claim current production parity.
- No remote merge, production publication, DNS change, or external editorial submission is part of this increment.

## Verification

- First regression caught the word “secret” in a section heading. Replaced the wording without weakening the guard; all 161 tests then passed.
- First browser check found project-page hydration mismatched the server and client observation timestamps. Added request-scoped Query cache transfer and disabled catalog actions until hydrated; repeat browser check passed with no page errors.
- Additional repair files: `src/router.tsx`, `src/components/billing-catalog-panel.tsx`. Acceptance: no hydration errors on projects, project details, or the try-it route.
- Browser verified all three rewritten article URLs, catalog-check interactions on both pages, project detail and try-it query routes, and the 320px mobile inquiry page. Payment processing and actual email delivery were not exercised.
- Required package compatibility update applied. Latest build check reports build OK. All 162 tests across 23 files pass, including strict editorial checks and query-cache transfer regression.
- Checkpoint records the local source changes only. Remote main reconciliation, founder publication approval, external newsletter delivery, and personal inbox authorization remain separate gates.