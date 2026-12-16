import { ClearAnswers } from "@/components/clear-answers";
import { runtimeAnswer, evidenceAnswer, inquiryAnswer } from "@/lib/search-answers";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { PromptSandbox } from "@/components/prompt-sandbox";
import { pageHead } from "@/lib/content";
import { getGuideStatus } from "@/lib/ai.functions";

const guideQuery = queryOptions({
  queryKey: ["guide-status"],
  queryFn: () => getGuideStatus(),
  staleTime: 60_000,
});

export const Route = createFileRoute("/try")({
  head: () =>
    pageHead(
      "PromptOS & Chief AI Prompt Previews",
      "Try local instruction-design and decision-review examples. Optional answers use a separate, approval-gated AI guide—not the original runtimes.",
      { path: "/try" },
    ),
  loader: ({ context }) => {
    return context.queryClient.ensureQueryData(guideQuery);
  },
  errorComponent: () => (
    <div className="container-page page-content">
      <h1>Try-it could not load.</h1>
      <p>Please refresh to check the guide’s availability.</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="container-page page-content">Try-it page not found.</div>
  ),
  component: TryPage,
});

function TryPage() {
  const {
    data: { enabled },
  } = useSuspenseQuery(guideQuery);
  return (
    <div className="container-page page-content">
      <div className="page-heading">
        <div className="eyebrow">From curiosity to clarity</div>
        <h1>Try an idea. Shape a better prompt.</h1>
        <p>
          A hands-on introduction to PromptOS and Chief AI concepts. Free local previews, separate
          from Jussray’s original systems.
        </p>
      </div>
      <div className="project-detail-grid">
        <PromptSandbox aiEnabled={enabled} />
        <aside className="space-y-6 min-w-0">
          <h2 className="section-title">
            Two ways to think.
            <br />
            One useful starting point.
          </h2>
          <div>
            <h3 className="text-primary mb-2">PromptOS · Instruction design</h3>
            <p className="intro-copy">
              Turn a task into a goal, relevant context, constraints, an output format, and a way to
              check the result.
            </p>
          </div>
          <div>
            <h3 className="text-primary mb-2">Chief AI · Decision review</h3>
            <p className="intro-copy">
              Frame a decision around evidence, assumptions, alternatives, risks, and a reversible
              next step. The example proposes; it never executes.
            </p>
          </div>
          <p className="detail-note">
            Local previews are generic templates, not original product internals. Optional AI
            answers use the separate site guide when approved; neither is proof of a deployed
            product capability.
          </p>
          <Button asChild>
            <Link to="/build-with-us">
              Have a custom build in mind? <ArrowRight />
            </Link>
          </Button>
          <div>
            <Link className="text-link" to="/lab">
              Explore the full Lab <ArrowRight />
            </Link>
          </div>
        </aside>
      </div>
      <ClearAnswers answers={[runtimeAnswer, evidenceAnswer, inquiryAnswer]} />
    </div>
  );
}
