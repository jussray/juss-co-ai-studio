/** Provider-only draft transport. No publish, send, schedule or subscriber mutation. */
import { readBoundedJson } from "@/lib/bounded-json";

const PUBLICATION = /^pub_[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const POST = /^post_[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

type Config = { publication: string; key: string };
type Draft = { title: string; html: string };

function config(): Config | null {
  const publication = process.env["BEEHIIV_PUBLICATION_ID"] ?? "";
  const key = process.env["BEEHIIV_API_KEY"] ?? "";
  return PUBLICATION.test(publication) && key.trim() && key === key.trim()
    ? { publication, key }
    : null;
}

/** Configuration is not an observed provider connection or plan entitlement. */
export function beehiivConfiguration() {
  return config() ? ("configured_unverified" as const) : ("not_configured" as const);
}

function endpoint(c: Config, post?: string) {
  return `https://api.beehiiv.com/v2/publications/${c.publication}/posts${post ? `/${post}` : ""}`;
}

function options(c: Config) {
  return {
    headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
    redirect: "error" as const,
    credentials: "omit" as const,
    signal: AbortSignal.timeout(10000),
  };
}

/**
 * Call only after a durable, destination-bound claim. A 201 proves acceptance,
 * not completion. Any ambiguous result must be held for reconciliation.
 */
export async function createBeehiivDraft(draft: Draft, publication: string) {
  const c = config();
  if (!c || c.publication !== publication)
    return { state: "blocked" as const, reason: "publication_not_verified" };
  if (!draft.title.trim() || !draft.html.trim())
    return { state: "blocked" as const, reason: "invalid_draft" };
  try {
    const response = await fetch(endpoint(c), {
      ...options(c),
      method: "POST",
      body: JSON.stringify({ title: draft.title, body_content: draft.html, status: "draft" }),
    });
    if (response.status !== 201) {
      void response.body?.cancel().catch(() => undefined);
      return { state: "unknown" as const, reason: "creation_not_confirmed" };
    }
    const body = (await readBoundedJson(response, 65536)) as { data?: { id?: string } };
    const id = body.data?.id;
    if (typeof id !== "string" || !POST.test(id))
      return { state: "unknown" as const, reason: "missing_post_identity" };
    return { state: "accepted" as const, postId: id };
  } catch {
    return { state: "unknown" as const, reason: "creation_not_confirmed" };
  }
}

/** Reconcile only the previously recorded post ID; never issue another POST. */
export async function readBeehiivDraft(publication: string, postId: string) {
  const c = config();
  if (!c || c.publication !== publication || !POST.test(postId))
    return { state: "blocked" as const };
  try {
    const response = await fetch(endpoint(c, postId), { ...options(c), method: "GET" });
    if (response.status === 202) {
      void response.body?.cancel().catch(() => undefined);
      return { state: "accepted" as const };
    }
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      return { state: "unknown" as const };
    }
    const body = (await readBoundedJson(response, 65536)) as {
      data?: { id?: string; status?: string };
    };
    return body.data?.id === postId && body.data.status === "draft"
      ? { state: "draft_observed" as const }
      : { state: "unknown" as const };
  } catch {
    return { state: "unknown" as const };
  }
}
