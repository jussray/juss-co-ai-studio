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
- GitHub webhooks are verified by HMAC, claimed once per X-GitHub-Delivery before any side effect, and only create Ghost drafts after the sauce-guard check; commit messages never leave normalization, so retries and internals cannot leak or duplicate.

## Scheduled task continuity and export
- Follow [docs/automation-task-policy.md](docs/automation-task-policy.md) and the portable [task specification](docs/automation-tasks.json). Add to relevant existing scheduled tasks without replacing their purpose, ID, schedule, or enabled state; export sanitized changes and receipts. Do not create, close, delete, pause, or repurpose tasks merely to make room. GitHub issue closure remains evidence-gated.
- editorial_audit, webhook_deliveries and editorial_settings are server-only (no RLS policies); /lab reads safe summaries via server functions, so audit internals are never directly queryable.
- Retries claim rows with conditional status updates (failed → processing/pending) and Ghost "unknown" outcomes are never auto-retried, so retries cannot duplicate drafts.
- Lab write actions (retry, save thresholds) require the LAB_ADMIN_TOKEN secret, compared in constant time on the server, because the site has no sign-in.
