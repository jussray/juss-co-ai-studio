import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { findProject } from "./content";
import { prepareEditorial } from "./editorial";
import { readPublicUpdates } from "./public-telemetry";

export const draftEditorial = createServerFn({ method: "GET" })
  .inputValidator((value: unknown) => z.object({ slug: z.string().max(100) }).parse(value))
  .handler(async ({ data }) => {
    const project = findProject(data.slug);
    if (!project) return { status: "unavailable" as const, reason: "Project not listed." };
    const result = await readPublicUpdates(project.slug);
    if (result.error)
      return { status: "unavailable" as const, reason: "Public source could not be checked." };
    return prepareEditorial({
      name: project.name,
      repo: project.repo,
      observedAt: result.observedAt,
      updates: result.updates,
    });
  });
