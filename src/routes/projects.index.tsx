import { collectionData, jsonLd } from "@/lib/search-content";
import { BillingCatalogPanel } from "@/components/billing-catalog-panel";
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
  head: () => ({
    ...pageHead(
      "Founder-Built AI Projects",
      "Explore Founder Control Room, Chief AI Machine, PromptOS, SolContinuity and the wider Juss & Co portfolio. Public source activity is not launch proof.",
      { path: "/projects" },
    ),
    scripts: [jsonLd(collectionData("projects"))],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(projectsQuery),
  component: Builds,
});
function Builds() {
  const { data } = useSuspenseQuery(projectsQuery);
  return (
    <div className="container-page">
      <div className="page-heading">
        <div className="eyebrow">The Juss & Co ecosystem</div>
        <h1>Our AI projects: Thoughts becoming things.</h1>
        <p>
          Many builds. Different jobs. One belief: technology should turn possibility into something
          useful.
        </p>
        <div className="mt-6">
          <SourceBadge />
        </div>
      </div>
      <div className="page-content">
        <ProjectCards />
        <BillingCatalogPanel />
        <section className="section">
          <h2 className="section-title">The public source trail.</h2>
          <p className="intro-copy">
            Current repository facts from GitHub. Open issue and pull-request counts describe the
            work queue, not a completion percentage. Code activity and product readiness are
            different things.
          </p>
          {data.observedAt && (
            <p className="text-xs text-muted-foreground mt-3">
              Source checked: {data.observedAt} (UTC). Activity is not milestone completion.
            </p>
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
                    {r.language ?? "Language not listed"} · {r.stargazers_count} stars ·{" "}
                    {r.open_issues_count} open issues and pull requests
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
