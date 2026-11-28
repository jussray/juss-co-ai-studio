import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ProjectCards, SourceBadge } from "@/components/site";
import { getProjects } from "@/lib/github.functions";
import { pageHead, projects } from "@/lib/content";
export const projectsQuery = queryOptions({
  queryKey: ["public-projects"],
  queryFn: () => getProjects(),
  staleTime: 15 * 60 * 1000,
});
export const Route = createFileRoute("/projects/")({
  head: () =>
    pageHead(
      "The AI builds",
      "Explore Founder Control Room, Chief AI, PromptOS, and SOL. See Jussray’s public GitHub source and honest project status.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(projectsQuery),
  component: Builds,
});
function Builds() {
  const { data } = useSuspenseQuery(projectsQuery);
  return (
    <div className="container-page">
      <div className="page-heading">
        <div className="eyebrow">The Juss & Co ecosystem</div>
        <h1>Thoughts becoming things.</h1>
        <p>
          Four builds. Different jobs. One belief: technology should turn possibility into something
          useful.
        </p>
        <div className="mt-6">
          <SourceBadge />
        </div>
      </div>
      <div className="page-content">
        <ProjectCards />
        <section className="section">
          <h2 className="section-title">The public source trail.</h2>
          <p className="intro-copy">
            Current repository facts from GitHub. Code activity and product readiness are different
            things.
          </p>
          {data.observedAt && (
            <p className="text-xs text-muted-foreground mt-3">Source checked: {data.observedAt} (UTC). Activity is not milestone completion.</p>
          )}
          {data.error ? (
            <p className="error-note">{data.error} You can still open the repositories below.</p>
          ) : data.repos.length === 0 ? (
            <p className="intro-copy">No allowlisted public repositories returned.</p>
          ) : (
            data.repos.map((r) => (
              <a
                href={r.html_url}
                key={r.name}
                target="_blank"
                rel="noreferrer"
                className="update-row"
              >
                <div>
                  <p>{projects.find((p) => p.repo === r.name)?.name}</p>
                  <span>
                    {r.language ?? "Language not listed"} · {r.stargazers_count} stars
                  </span>
                </div>
                <span>
                  Source updated{" "}
                  {new Date(r.pushed_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </span>
              </a>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
