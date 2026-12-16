import { ClearAnswers } from "@/components/clear-answers";
import { founderAnswer, evidenceAnswer, runtimeAnswer, paymentAnswer } from "@/lib/search-answers";
import { breadcrumbData, jsonLd, projectData, projectSearchTitle } from "@/lib/search-content";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowUpRight, ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectIcon, SourceBadge } from "@/components/site";
import { findProject, pageHead } from "@/lib/content";
import { getProjectUpdates } from "@/lib/github.functions";
const updatesQuery = (slug: string) =>
  queryOptions({
    queryKey: ["project-updates", slug],
    queryFn: () => getProjectUpdates({ data: { slug } }),
    staleTime: 15 * 60 * 1000,
  });
export const Route = createFileRoute("/projects/$slug")({
  loader: async ({ params, context }) => {
    const project = findProject(params.slug);
    if (!project) throw notFound();
    await context.queryClient.ensureQueryData(updatesQuery(params.slug));
    return project;
  },
  head: ({ loaderData }) => ({
    ...pageHead(
      loaderData ? projectSearchTitle(loaderData) : "Project unavailable",
      loaderData?.description ?? "This Juss & Co project could not be found.",
      loaderData ? { path: `/projects/${loaderData.slug}` } : { noindex: true },
    ),
    scripts: loaderData
      ? [
          jsonLd(projectData(loaderData)),
          jsonLd(breadcrumbData("projects", loaderData.name, loaderData.slug)),
        ]
      : [],
  }),
  component: ProjectDetail,
});
function ProjectDetail() {
  const project = Route.useLoaderData();
  const { data } = useSuspenseQuery(updatesQuery(project.slug));
  const [embed, setEmbed] = useState(false);
  return (
    <div className="container-page">
      <div className="page-heading">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-3">
          <Link to="/" className="text-link">
            Home
          </Link>
          <span>/</span>
          <Link to="/projects" className="text-link">
            <ArrowLeft /> All builds
          </Link>
          <span>/</span>
          <span aria-current="page">{project.name}</span>
        </nav>
        <div className="eyebrow mt-7">{project.code} / Juss & Co</div>
        <h1>{project.name}</h1>
        <p>{project.description}</p>
      </div>
      <div className="page-content">
        <div className="project-detail-grid">
          <div>
            <div className="project-art detail-art" data-project={project.slug}>
              <ProjectIcon slug={project.slug} />
            </div>
            <div className="facts">
              <div>
                <dt>Build status</dt>
                <dd>{project.status}</dd>
              </div>
              <div>
                <dt>Owner</dt>
                <dd>Jussray / Juss & Co</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{data.error ? "Public access not confirmed" : "Public GitHub repository"}</dd>
              </div>
              <div>
                <dt>Original runtime</dt>
                <dd>Not verified here</dd>
              </div>
            </div>
          </div>
          <div>
            <h2 className="section-title mt-0">The simple version.</h2>
            <p className="intro-copy">{project.purpose}</p>
            <div className="detail-note">
              This page shows public source activity. The AI guide is a separate assistant—not the
              original {project.name} runtime. Private founder controls remain private.
            </div>
            <div className="hero-actions">
              <Button asChild>
                <a
                  href={`https://github.com/Jussray/${project.repo}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open the source <ArrowUpRight />
                </a>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/lab">
                  Ask the AI guide <ArrowUpRight />
                </Link>
              </Button>
            </div>
            {project.homepage && (
              <div className="mt-6 flex gap-3 flex-wrap">
                <Button variant="outline" asChild>
                  <a href={project.homepage} target="_blank" rel="noreferrer">
                    Visit listed app <ExternalLink />
                  </a>
                </Button>
                <Button variant="ghost" onClick={() => setEmbed(!embed)}>
                  {embed ? "Close app view" : "Open app view"}
                </Button>
                <p className="text-xs text-muted-foreground w-full">
                  Listed destination. Availability and sign-in are controlled by that app.
                </p>
              </div>
            )}
          </div>
        </div>
        {embed && project.homepage && (
          <div>
            <iframe
              className="embed-frame"
              title={`${project.name} listed application`}
              src={project.homepage}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              loading="lazy"
            />
            <p className="text-xs text-muted-foreground mt-2">
              If the app blocks this view, use “Visit listed app” above.
            </p>
          </div>
        )}
        <ClearAnswers
          answers={[
            founderAnswer,
            evidenceAnswer,
            project.slug === "jusspay" ? paymentAnswer : runtimeAnswer,
          ]}
        />
        <section className="section">
          <h2 className="section-title">The public roadmap.</h2>
          <p className="intro-copy">
            Up to 20 GitHub milestones. Percentages measure closed items within each listed
            milestone, not overall product readiness or verified delivery.
          </p>
          {data.roadmap.error ? (
            <p className="error-note">{data.roadmap.error}</p>
          ) : data.roadmap.milestones.length === 0 ? (
            <p className="intro-copy">
              No public milestones returned. Overall progress is unknown.
            </p>
          ) : (
            <div className="space-y-4">
              {data.roadmap.milestones.map((m) => (
                <div key={m.number} className="detail-note">
                  <a href={m.url} target="_blank" rel="noreferrer" className="text-link">
                    {m.title} <ArrowUpRight />
                  </a>
                  <p className="text-sm mt-2">
                    {m.state} · {m.closed} closed / {m.open} open
                  </p>
                  {m.progress === null ? (
                    <p className="text-xs">No scoped items; progress unknown.</p>
                  ) : (
                    <>
                      <progress
                        className="w-full accent-primary"
                        aria-label={m.title}
                        value={m.progress}
                        max={100}
                      />
                      <span className="text-xs">{m.progress}% of scoped items closed</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
          {data.roadmap.observedAt && (
            <p className="text-xs text-muted-foreground mt-3">
              Roadmap checked: {data.roadmap.observedAt} (UTC).
            </p>
          )}
        </section>
        <section className="section">
          <h2 className="section-title">Published release notes.</h2>
          <p className="intro-copy">
            Up to five public GitHub releases, including clearly labeled prereleases. A release
            record does not establish deployment or product readiness.
          </p>
          {data.releaseNotes.error ? (
            <p className="error-note">{data.releaseNotes.error}</p>
          ) : data.releaseNotes.releases.length === 0 ? (
            <p className="intro-copy">No published release notes returned.</p>
          ) : (
            data.releaseNotes.releases.map((release) => (
              <article key={release.id} className="detail-note mb-4">
                <a href={release.url} target="_blank" rel="noreferrer" className="text-link">
                  {release.title} <ArrowUpRight />
                </a>
                <p className="text-xs mt-2">
                  {release.tag} · {release.prerelease ? "Prerelease" : "Release"} ·{" "}
                  {release.publishedAt} (UTC)
                </p>
                {release.notes && (
                  <p className="text-sm whitespace-pre-wrap break-words mt-2">{release.notes}</p>
                )}
              </article>
            ))
          )}
          {data.releaseNotes.observedAt && (
            <p className="text-xs text-muted-foreground mt-3">
              Release notes checked: {data.releaseNotes.observedAt} (UTC).
            </p>
          )}
        </section>
        <section className="section">
          <h2 className="section-title">Latest source updates.</h2>
          <div className="mt-4">
            <SourceBadge />
          </div>
          {data.observedAt && (
            <p className="text-xs text-muted-foreground mt-3">
              Source checked: {data.observedAt} (UTC). Not a launch or milestone receipt.
            </p>
          )}
          {data.error ? (
            <p className="error-note">{data.error}</p>
          ) : data.updates.length === 0 ? (
            <p className="intro-copy">No recent public commits returned.</p>
          ) : (
            data.updates.map((c) => (
              <a key={c.sha} href={c.url} target="_blank" rel="noreferrer" className="update-row">
                <div>
                  <p>{c.message}</p>
                  <span>{c.sha.slice(0, 7)}</span>
                </div>
                <span>
                  {c.date
                    ? new Date(c.date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })
                    : "Date unavailable"}{" "}
                  <ArrowUpRight className="inline size-3" />
                </span>
              </a>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
