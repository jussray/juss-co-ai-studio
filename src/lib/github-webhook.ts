import { z } from "zod";

export const ECOSYSTEM_REPOS = [
  "founder-control-room",
  "chief-ai-machine",
  "promptos",
  "solcontinuity",
] as const;
export type EcosystemRepo = (typeof ECOSYSTEM_REPOS)[number];

export async function verifyGithubSignature(body: string, header: string | null, secret: string) {
  if (!header?.startsWith("sha256=") || !secret) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  const expected = "sha256=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (expected.length !== header.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ header.charCodeAt(i);
  return diff === 0;
}

const pushSchema = z.object({
  ref: z.string(),
  repository: z.object({
    name: z.string(),
    private: z.boolean(),
    owner: z.object({ login: z.string() }),
    default_branch: z.string(),
  }),
  commits: z
    .array(z.object({ id: z.string(), timestamp: z.string(), distinct: z.boolean().optional() }))
    .max(2048),
});

/** Normalize a push event into the prepared commit model. Commit messages, authors and file lists are dropped on purpose. */
export function normalizePush(
  payload: unknown,
):
  | { ok: true; repo: EcosystemRepo; updates: { sha: string; date: string | null }[] }
  | { ok: false; reason: string } {
  const parsed = pushSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, reason: "malformed_payload" };
  const { repository: r, ref, commits } = parsed.data;
  if (r.owner.login !== "Jussray" || !(ECOSYSTEM_REPOS as readonly string[]).includes(r.name))
    return { ok: false, reason: "repo_not_allowlisted" };
  if (r.private) return { ok: false, reason: "private_repo" };
  if (ref !== `refs/heads/${r.default_branch}`) return { ok: false, reason: "not_default_branch" };
  const updates = commits
    .filter((c) => c.distinct !== false && /^[a-f0-9]{40}$/.test(c.id))
    .map((c) => ({
      sha: c.id,
      date: Number.isFinite(Date.parse(c.timestamp)) ? new Date(c.timestamp).toISOString() : null,
    }));
  if (!updates.length) return { ok: false, reason: "no_verified_commits" };
  return { ok: true, repo: r.name as EcosystemRepo, updates };
}
