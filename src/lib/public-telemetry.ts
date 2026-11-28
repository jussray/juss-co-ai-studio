import { z } from "zod";
import { findProject } from "./content";

const commitSchema = z.array(z.object({
  sha: z.string().regex(/^[a-f0-9]{40}$/),
  commit: z.object({
    message: z.string(),
    author: z.object({ date: z.string().datetime({ offset: true }) }).nullable(),
  }),
}));

export async function readPublicUpdates(slug: string, request: typeof fetch = fetch) {
  const unavailable = { updates: [], observedAt: null, error: "Public source updates are unavailable." };
  const project = findProject(slug);
  if (!project) return unavailable;
  const path = `https://api.github.com/repos/Jussray/${project.repo}`;
  const options: RequestInit = {
    headers: { Accept: "application/vnd.github+json" },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  };
  try {
    // Anonymous access is intentional: even a visibility change between requests
    // cannot grant this public endpoint access to private commit history.
    const metadata = await request(path, options);
    if (!metadata.ok || z.object({ private: z.literal(false) }).safeParse(await metadata.json()).success === false)
      return unavailable;
    const commits = await request(`${path}/commits?per_page=5`, options);
    if (!commits.ok) return unavailable;
    const data = commitSchema.parse(await commits.json());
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
