import { createServerFn } from "@tanstack/react-start";
import { projects } from "./content";
import { selectPublicPortfolio } from "./portfolio";
import { readPublicUpdates, readPublicMilestones } from "./public-telemetry";
import { z } from "zod";
const repoSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  html_url: z.string(),
  homepage: z.string().nullable(),
  language: z.string().nullable(),
  stargazers_count: z.number(),
  pushed_at: z.string(),
  private: z.boolean(),
  default_branch: z.string(),
  open_issues_count: z.number().int().nonnegative(),
});
async function github(path: string) {
  const appKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["GITHUB_API_KEY"];
  if (!appKey || !connectionKey) throw new Error("GitHub is not connected.");
  const response = await fetch(`https://connector-gateway.lovable.dev/github${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${appKey}`,
      "X-Connection-Api-Key": connectionKey,
    },
  });
  if (!response.ok) {
    console.error(`GitHub request failed (${response.status})`);
    throw new Error(`GitHub request failed (${response.status}).`);
  }
  return response.json();
}
export const getProjects = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const result: z.infer<typeof repoSchema>[] = [];
    for (let page = 1; page <= 10; page++) {
      const batch = z.array(repoSchema).parse(await github(`/users/Jussray/repos?per_page=100&sort=updated&page=${page}`));
      result.push(...batch);
      if (batch.length < 100 || selectPublicPortfolio(result).length === projects.length) break;
      if (page === 10) throw new Error("Public repository listing incomplete");
    }
    return {
      repos: selectPublicPortfolio(result),
      observedAt: new Date().toISOString(),
      error: null,
    };
  } catch {
    return {
      repos: [],
      observedAt: null,
      error: "GitHub updates are temporarily unavailable.",
    };
  }
});
export const getProjectUpdates = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ slug: z.string() }).parse(input))
  .handler(async ({ data }) => {
    const [updates, roadmap] = await Promise.all([
      readPublicUpdates(data.slug),
      readPublicMilestones(data.slug),
    ]);
    return { ...updates, roadmap };
  });
