import { z } from "zod";
import { findProject } from "./content";
import { readBoundedJson } from "./bounded-json";

const commitSchema = z.array(
  z.object({
    sha: z.string().regex(/^[a-f0-9]{40}$/),
    commit: z.object({
      message: z.string(),
      author: z.object({ date: z.string().datetime({ offset: true }) }).nullable(),
    }),
  }),
);

export async function readPublicUpdates(slug: string, request: typeof fetch = fetch) {
  const unavailable = {
    updates: [],
    observedAt: null,
    error: "Public source updates are unavailable.",
  };
  const project = findProject(slug);
  if (!project) return unavailable;
  const path = `https://api.github.com/repos/Jussray/${project.repo}`;
  const options: RequestInit = {
    headers: { Accept: "application/vnd.github+json" },
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(8000),
  };
  try {
    // Anonymous access is intentional: even a visibility change between requests
    // cannot grant this public endpoint access to private commit history.
    const metadata = await request(path, options);
    if (
      z.object({ private: z.literal(false) }).safeParse(await readBoundedJson(metadata, 131072))
        .success === false
    )
      return unavailable;
    const commits = await request(`${path}/commits?per_page=5`, options);
    const data = commitSchema.max(5).parse(await readBoundedJson(commits, 524288));
    return {
      updates: data.map((c) => ({
        sha: c.sha,
        url: `https://github.com/Jussray/${project.repo}/commit/${c.sha}`,
        message: c.commit.message.split("\n")[0],
        date: c.commit.author?.date ?? null,
      })),
      observedAt: new Date().toISOString(),
      error: null,
    };
  } catch {
    return unavailable;
  }
}

const milestoneSchema = z.array(
  z.object({
    number: z.number().int().positive(),
    title: z.string().min(1),
    state: z.enum(["open", "closed"]),
    open_issues: z.number().int().nonnegative(),
    closed_issues: z.number().int().nonnegative(),
  }),
);

export function milestoneProgress(open: number, closed: number): number | null {
  const total = open + closed;
  return total > 0 ? Math.round((closed / total) * 100) : null;
}

export async function readPublicMilestones(slug: string, request: typeof fetch = fetch) {
  const unavailable = {
    milestones: [],
    observedAt: null,
    error: "Public milestone data is unavailable.",
  };
  const project = findProject(slug);
  if (!project) return unavailable;
  const path = `https://api.github.com/repos/Jussray/${project.repo}`;
  const options: RequestInit = {
    headers: { Accept: "application/vnd.github+json" },
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(8000),
  };
  try {
    const metadata = await request(path, options);
    if (
      !z.object({ private: z.literal(false) }).safeParse(await readBoundedJson(metadata, 131072))
        .success
    )
      return unavailable;
    const response = await request(
      `${path}/milestones?state=all&per_page=20&sort=due_on&direction=asc`,
      options,
    );
    const milestones = milestoneSchema.max(20).parse(await readBoundedJson(response, 524288));
    return {
      milestones: milestones.map((m) => ({
        number: m.number,
        title: m.title,
        state: m.state,
        open: m.open_issues,
        closed: m.closed_issues,
        progress: milestoneProgress(m.open_issues, m.closed_issues),
        url: `https://github.com/Jussray/${project.repo}/milestone/${m.number}`,
      })),
      observedAt: new Date().toISOString(),
      error: null,
    };
  } catch {
    return unavailable;
  }
}
