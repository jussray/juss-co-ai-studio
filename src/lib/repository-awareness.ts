import { z } from "zod";
import { readBoundedJson } from "./bounded-json";

const rowSchema = z.object({
  id: z.number().int().positive().safe(),
  name: z.string().regex(/^[A-Za-z0-9_.-]{1,100}$/),
  owner: z.object({ login: z.string() }),
  private: z.boolean(),
  archived: z.boolean(),
});
type Repository = z.infer<typeof rowSchema>;

export function reconcileRepositoryAwareness(
  rows: Repository[],
  approved: readonly string[],
  reportedTotal?: number,
) {
  const byId = new Map<number, Repository>();
  for (const row of rows) {
    const prior = byId.get(row.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row)) {
      throw new Error("Repository inventory changed during observation");
    }
    byId.set(row.id, row);
  }
  const publicRows = [...byId.values()].filter(
    (r) => r.owner.login.toLowerCase() === "jussray" && !r.private,
  );
  const eligible = publicRows
    .filter((r) => !r.archived && r.name.toLowerCase() !== "jbh-private")
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const known = new Set(approved.map((name) => name.toLowerCase()));
  const seen = new Set(eligible.map((r) => r.name.toLowerCase()));
  return {
    publicObserved: publicRows.length,
    excludedPublicCount: publicRows.length - eligible.length,
    eligible,
    candidates: eligible.filter((r) => !known.has(r.name.toLowerCase())),
    notObserved: approved.filter((name) => !seen.has(name.toLowerCase())),
    reportedTotal: reportedTotal ?? null,
    unobservedAgainstReportedTotal:
      reportedTotal === undefined ? null : Math.max(0, reportedTotal - publicRows.length),
    scope: "public_inventory_only" as const,
    authorizesPublication: false as const,
  };
}

/** A complete bounded public inventory. No credentials, private API access or side effects. */
export async function readRepositoryAwareness(
  approved: readonly string[],
  request: typeof fetch = fetch,
  reportedTotal?: number,
) {
  const rows: Repository[] = [];
  for (let page = 1; page <= 10; page++) {
    const response = await request(
      `https://api.github.com/users/jussray/repos?type=owner&per_page=100&sort=full_name&direction=asc&page=${page}`,
      {
        headers: { Accept: "application/vnd.github+json" },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    const batch = z
      .array(rowSchema)
      .max(100)
      .parse(await readBoundedJson(response, 2097152));
    rows.push(...batch);
    if (batch.length < 100) {
      return reconcileRepositoryAwareness(rows, approved, reportedTotal);
    }
  }
  throw new Error("Public repository inventory incomplete");
}
