/** Creates Ghost drafts only. Never publishes or emails. */
export async function createGhostDraft(title: string, html: string) {
  const lovable = process.env["LOVABLE_API_KEY"];
  const ghost = process.env["GHOST_API_KEY"];
  if (!lovable || !ghost) return { ok: false as const, reason: "ghost_not_connected" };
  try {
    const res = await fetch("https://connector-gateway.lovable.dev/ghost/posts/?source=html", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovable}`,
        "X-Connection-Api-Key": ghost,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ posts: [{ title, html, status: "draft", tags: ["Build notes"] }] }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    // Never buffer or log provider response contents.
    void res.body?.cancel().catch(() => undefined);
    if (!res.ok) return { ok: false as const, reason: `ghost_error_${res.status}` };
    return { ok: true as const };
  } catch {
    // A failed transport does not establish whether Ghost created the draft.
    // Do not retry: the webhook delivery has already been claimed.
    return { ok: false as const, reason: "ghost_delivery_unknown" };
  }
}
