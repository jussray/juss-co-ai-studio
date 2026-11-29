import { createFileRoute } from "@tanstack/react-router";
import { normalizePush } from "@/lib/github-webhook";
import { authenticateGithubRequest } from "@/lib/webhook-request";
import { buildDraft, editorialCheck } from "@/lib/sauce-guard";
import { projects } from "@/lib/content";

export const Route = createFileRoute("/api/public/github-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["GITHUB_WEBHOOK_SECRET"] ?? "";
        const authenticated = await authenticateGithubRequest(request, secret);
        if (!authenticated.ok) {
          const message =
            authenticated.status === 413
              ? "Too large"
              : authenticated.status === 401
                ? "Invalid signature"
                : "Bad request body";
          return new Response(message, { status: authenticated.status });
        }
        const { body } = authenticated;
        const delivery = request.headers.get("x-github-delivery") ?? "";
        const event = request.headers.get("x-github-event") ?? "";
        if (!/^[A-Za-z0-9-]{8,100}$/.test(delivery))
          return new Response("Missing delivery", { status: 400 });
        if (event === "ping") return Response.json({ ok: true });
        if (event !== "push") return Response.json({ ignored: event });

        let payload: unknown;
        try {
          payload = JSON.parse(body);
        } catch {
          return new Response("Bad JSON", { status: 400 });
        }
        const normalized = normalizePush(payload);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Idempotency: first writer wins; retries of the same delivery stop here.
        const { data: claimed, error } = await supabaseAdmin
          .from("webhook_deliveries")
          .upsert(
            { delivery_id: delivery, event, repo: normalized.ok ? normalized.repo : null },
            { onConflict: "delivery_id", ignoreDuplicates: true },
          )
          .select("delivery_id");
        if (error) return new Response("Storage unavailable", { status: 503 });
        if (!claimed?.length) return Response.json({ duplicate: true });
        if (!normalized.ok) return Response.json({ ignored: normalized.reason });

        const project = projects.find((p) => p.repo === normalized.repo)!;
        const draft = buildDraft(project, normalized.updates.length, new Date().toISOString());
        const check = editorialCheck(draft.text);
        let created = false;
        const reasons = [...check.reasons];
        if (check.decision === "passed") {
          const { createGhostDraft } = await import("@/lib/ghost.server");
          const result = await createGhostDraft(draft.title, draft.html);
          created = result.ok;
          if (!result.ok) reasons.push(result.reason);
        }
        await supabaseAdmin.from("editorial_audit").insert({
          delivery_id: delivery,
          repo: normalized.repo,
          commit_count: normalized.updates.length,
          decision: check.decision,
          reasons,
          ghost_draft_created: created,
        });
        return Response.json({ decision: check.decision, draft_created: created });
      },
    },
  },
});
