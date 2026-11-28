import { createServerFn } from "@tanstack/react-start";
import { projects, findProject } from "./content";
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
    const body = await response.text();
    console.error(`GitHub [${response.status}]: ${body}`);
    throw new Error(`GitHub request failed (${response.status}).`);
  }
  return response.json();
}
export const getProjects = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const result = z
      .array(repoSchema)
      .parse(await github("/users/Jussray/repos?per_page=100&sort=updated"));
    return {
      repos: result.filter((r) => !r.private && projects.some((p) => p.repo === r.name)),
      error: null,
    };
  } catch (error) {
    return {
      repos: [],
      error: error instanceof Error ? error.message : "GitHub updates are temporarily unavailable.",
    };
  }
});
export const getProjectUpdates = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ slug: z.string() }).parse(input))
  .handler(async ({ data }) => {
    const project = findProject(data.slug);
    if (!project) throw new Error("Unknown project");
    try {
      const result = z
        .array(
          z.object({
            sha: z.string(),
            html_url: z.string(),
            commit: z.object({
              message: z.string(),
              author: z.object({ name: z.string(), date: z.string() }).nullable(),
            }),
          }),
        )
        .parse(await github(`/repos/Jussray/${project.repo}/commits?per_page=5`));
      return {
        updates: result.map((c) => ({
          sha: c.sha,
          url: c.html_url,
          message: c.commit.message.split("\n")[0],
          date: c.commit.author?.date ?? null,
        })),
        error: null,
      };
    } catch (error) {
      return {
        updates: [],
        error: error instanceof Error ? error.message : "Source updates are unavailable.",
      };
    }
  });
