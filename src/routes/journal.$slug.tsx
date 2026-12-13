import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { findArticle, pageHead } from "@/lib/content";
export const Route = createFileRoute("/journal/$slug")({
  loader: ({ params }) => {
    const article = findArticle(params.slug);
    if (!article) throw notFound();
    return article;
  },
  head: ({ loaderData }) => ({
    ...pageHead(
      loaderData?.title ?? "Story unavailable",
      loaderData?.description ?? "This journal story is unavailable.",
      loaderData
        ? { type: "article", path: `/journal/${loaderData.slug}`, image: "/images/juss-world.jpg" }
        : { noindex: true },
    ),
    ...(loaderData
      ? {
          scripts: [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Article",
                headline: loaderData.title,
                description: loaderData.description,
                author: {
                  "@type": "Organization",
                  name: "Juss & Co Notes Desk",
                  url: "https://github.com/Jussray",
                },
                publisher: { "@type": "Organization", name: "Juss & Co" },
                articleSection: loaderData.category,
              }),
            },
          ],
        }
      : {}),
  }),
  component: Story,
});
function Story() {
  const article = Route.useLoaderData();
  return (
    <article className="container-page page-content">
      <div className="prose">
        <div className="page-heading">
          <Link to="/journal" className="text-link">
            <ArrowLeft /> The journal
          </Link>
          <div className="article-category mt-8">{article.category}</div>
          <h1>{article.title}</h1>
          <p>{article.description}</p>
          <div className="article-author">
            <span className="author-mark">J</span>
            <span>
              <a href="https://github.com/Jussray" target="_blank" rel="noreferrer">
                Juss & Co Notes Desk
              </a>{" "}
              <span className="mx-2">·</span>
              {article.read}
            </span>
          </div>
        </div>
        <img
          className="article-cover"
          src="/images/juss-world.jpg"
          alt="The star-lit Juss & Co creative world"
        />
        {article.sections.map((s) => (
          <section key={s.title}>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </section>
        ))}
        <div className="detail-note">
          Editorial introduction prepared for this site from public project descriptions. Not a
          verified runtime test or investment claim.
        </div>
        <h2>Follow the source.</h2>
        <p>
          <a href="https://github.com/Jussray" target="_blank" rel="noreferrer">
            Jussray on GitHub
          </a>{" "}
          ·{" "}
          <a href="https://jussco.company" target="_blank" rel="noreferrer">
            The Juss & Co company site
          </a>
        </p>
        <Link to="/projects" className="text-link">
          Explore the builds →
        </Link>
      </div>
    </article>
  );
}
