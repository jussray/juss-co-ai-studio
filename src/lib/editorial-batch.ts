import { z } from "zod";
import { readBoundedJson } from "./bounded-json";
import { projects } from "./content";
import { ECOSYSTEM_REPOS } from "./github-webhook";
import { readRepositoryAwareness } from "./repository-awareness";
import {
  buildGossipGirlDraft,
  checkGossipGirlDraft,
  DEFAULT_SETTINGS,
  type EditorialSettings,
} from "./sauce-guard";

export const EDITORIAL_AUTHOR = {
  name: "Juss & Co Notes Desk",
  githubUrl: "https://github.com/Jussray",
  automation: "automated_draft",
} as const;

const commitSchema = z
  .array(
    z.object({
      sha: z.string().regex(/^[a-f0-9]{40}$/),
      commit: z.object({ committer: z.object({ date: z.string().datetime({ offset: true }) }) }),
    }),
  )
  .max(5);

type Row =
  | { repo: string; status: "unknown" | "no_change_in_sample" | "withheld" }
  | {
      repo: string;
      status: "activity_sample";
      draft: { title: string; text: string };
      sources: string[];
      sourceKeys: string[];
      sampleLimitReached: boolean;
    };

async function readDraft(
  repo: string,
  request: typeof fetch,
  now: number,
  settings: EditorialSettings,
): Promise<Row> {
  const since = now - 24 * 60 * 60 * 1000;
  try {
    const response = await request(
      `https://api.github.com/repos/jussray/${encodeURIComponent(repo)}/commits?per_page=5&since=${encodeURIComponent(new Date(since).toISOString())}`,
      {
        headers: { Accept: "application/vnd.github+json" },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    const commits = commitSchema.parse(await readBoundedJson(response, 524288));
    if (
      commits.some((c) => {
        const time = Date.parse(c.commit.committer.date);
        return !Number.isFinite(time) || time < since || time > now;
      })
    )
      return { repo, status: "unknown" };
    const shas = [...new Set(commits.map((c) => c.sha))].sort();
    if (!shas.length) return { repo, status: "no_change_in_sample" };
    const project = projects.find((p) => p.repo?.toLowerCase() === repo.toLowerCase()) ?? {
      name: repo,
      slug: repo.toLowerCase(),
      description: "A project in the Juss & Co public portfolio.",
      purpose: "Follow its public development without assuming availability or readiness.",
    };
    const draft = buildGossipGirlDraft(
      project,
      shas.length,
      new Date(now).toISOString(),
      "rolling-24-hour-sample",
    );
    if (checkGossipGirlDraft(draft, settings).decision !== "passed") {
      return { repo, status: "withheld" };
    }
    return {
      repo,
      status: "activity_sample",
      draft: { title: draft.title, text: draft.text },
      sources: shas.map((sha) => `https://github.com/Jussray/${repo}/commit/${sha}`),
      sourceKeys: shas.map((sha) => `${repo.toLowerCase()}:${sha}`),
      sampleLimitReached: commits.length === 5,
    };
  } catch {
    return { repo, status: "unknown" };
  }
}

/** Bounded, founder-review-only batch. Discovery never authorizes publication. */
export async function runEditorialBatch(
  request: typeof fetch = fetch,
  now = Date.now(),
  approved: readonly string[] = ECOSYSTEM_REPOS,
  settings: EditorialSettings = DEFAULT_SETTINGS,
) {
  if (!Number.isFinite(now)) throw new Error("Invalid editorial observation time");
  const inventory = await readRepositoryAwareness(approved, request);
  const allow = new Set(approved.map((name) => name.toLowerCase()));
  const eligible = inventory.eligible.filter((r) => allow.has(r.name.toLowerCase()));
  const rows: Row[] = [];
  for (let i = 0; i < eligible.length; i += 4) {
    rows.push(
      ...(await Promise.all(
        eligible.slice(i, i + 4).map((r) => readDraft(r.name, request, now, settings)),
      )),
    );
  }
  return {
    status:
      inventory.notObserved.length || rows.some((r) => r.status === "unknown")
        ? ("partial" as const)
        : ("complete_sample" as const),
    author: EDITORIAL_AUTHOR,
    observedAt: new Date(now).toISOString(),
    scope: "approved_public_repository_sample" as const,
    candidates: inventory.candidates,
    notObserved: inventory.notObserved,
    publicObserved: inventory.publicObserved,
    rows,
    authorizesPublication: false as const,
    persisted: false as const,
  };
}
