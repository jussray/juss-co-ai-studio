import { createFileRoute } from "@tanstack/react-router";
import { normalizePush } from "@/lib/github-webhook";
import { authenticateGithubRequest } from "@/lib/webhook-request";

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
            {
              delivery_id: delivery,
              event,
              repo: normalized.ok ? normalized.repo : null,
              commit_count: normalized.ok ? normalized.updates.length : 0,
              status: normalized.ok ? "processing" : "ignored",
              attempts: 1,
              last_error: normalized.ok ? null : normalized.reason,
            },
            { onConflict: "delivery_id", ignoreDuplicates: true },
          )
          .select("delivery_id");
        if (error) return new Response("Storage unavailable", { status: 503 });
        if (!claimed?.length) {
          await supabaseAdmin.rpc("record_duplicate_delivery", { p_delivery_id: delivery });
          return Response.json({ duplicate: true });
        }
        if (!normalized.ok) return Response.json({ ignored: normalized.reason });

        const { processDelivery } = await import("@/lib/ingest.server");
        const result = await processDelivery(delivery, normalized.repo, normalized.updates.length);
        return Response.json(result, { status: result.status === "failed" ? 500 : 200 });
      },
    },
  },
});
