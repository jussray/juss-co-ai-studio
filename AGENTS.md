<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Application architecture

- Use shared Header/Footer in the root and Outlet-only parents for journal and project pages, so content URLs have independent metadata.
- Keep public project facts and editorial content in a browser-safe content module; fetch only allowlisted public repository data through server functions, so connector secrets and private founder data never reach visitors.
- Keep AI calls server-side; advisory perspectives and unpublished drafts are separate from original project runtimes, so the UI cannot imply deployment or execution proof.
- Do not collect newsletter addresses until the selected provider is connected and consent can be fulfilled, so disabled signups never imply successful subscriptions.
- GitHub webhooks are verified by HMAC, claimed once per X-GitHub-Delivery before any side effect, and only prepare editorial drafts after the sauce-guard check; commit messages never leave normalization, so retries and internals cannot leak or duplicate.

## Scheduled task continuity and export

- Follow [docs/automation-task-policy.md](docs/automation-task-policy.md) and the portable [task specification](docs/automation-tasks.json). Add to relevant existing scheduled tasks without replacing their purpose, ID, schedule, or enabled state; export sanitized changes and receipts. Do not create, close, delete, pause, or repurpose tasks merely to make room. GitHub issue closure remains evidence-gated.
- editorial_audit, webhook_deliveries and editorial_settings are server-only (no RLS policies); /lab reads safe summaries via server functions, so audit internals are never directly queryable.
- Retries claim rows with conditional status updates (failed → processing/pending) and historical Ghost or new newsletter "unknown" outcomes are never auto-retried, so retries cannot duplicate drafts.
- Lab write actions (retry, save thresholds) require the LAB_ADMIN_TOKEN secret, compared in constant time on the server, because the site has no sign-in.

## Lean Build v2.0 adoption (candidate)

For material build work, use the existing Lean Build incremental workflow and Goalfix for diagnosed failures. The shared contract is governed through Founder Control Room and PromptOS; a candidate does not supersede approved policy. Preserve existing repository and provider boundaries.

- Scope one testable increment, record the files and acceptance criterion in a persistent project ledger, read existing source, make the smallest repair, test, and commit a checkpoint only with truthful evidence.
- Run independent project increments in parallel; serialize overlapping writes and reuse existing pull requests. Investigate missing evidence rather than assuming missing implementation. Preserve prior failures and stop after two unsuccessful attempts on the same approach; record the blocker and alternate path.
- Apply existing approved challenge, regression, and verification frameworks; minimize token use without skipping checks. Record exact-head evidence and distinguish source, test, merge, deployment, and runtime state.
- This adoption grants no new execution, approval, credential, publication, or deployment authority. Preserve independent verification and project-specific restrictions.

- Auth: Lovable Cloud email/password + Google + Lovable; signed-in pages live under src/routes/_authenticated (client-only gate), profiles in public.profiles created by a signup trigger, because sessions live in browser storage.
- Client inquiries use a validated insert-only public server function and RLS, with no public reads or newsletter enrollment; random request IDs preserve retry safety without returning private records.
- Reuse PromptSandbox in /try and /lab: deterministic local previews remain separate from original runtimes, and optional AI answers use askGuide with its existing owner-approval gate.
- Reuse BillingCatalogPanel for public JussPay offer checks; keep catalog observation separate from checkout and payment readiness.
- Transfer the request-scoped QueryClient cache through router dehydrate/hydrate hooks, so initial public query results match between SSR and the browser.
- Existing journal dispatches retain their URLs and are checked against the strict GossipGirl title-and-body disclosure guard, so rewrites cannot relax reader-facing safety rules.

- Keep public structured data in the browser-safe search-content module, referencing one verified public origin and entity identifiers; never infer product readiness or publication dates from source activity.
- Keep public answer copy in search-answers and reuse ClearAnswers for visible public Q&A; new answer sections do not add FAQPage markup, and the existing About FAQ schema must match visible answers.
