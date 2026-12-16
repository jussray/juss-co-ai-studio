import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  Sparkles,
  Send,
  LoaderCircle,
  ShieldCheck,
  Compass,
  Hourglass,
  FilePenLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudioPlayground } from "@/components/studio-playground";
import { PeerRegistryPanel } from "@/components/peer-registry-panel";
import { EditorialAuditPanel } from "@/components/editorial-audit-panel";
import { askGuide, getGuideStatus } from "@/lib/ai.functions";
import { pageHead, projects, type ProjectSlug } from "@/lib/content";
export const Route = createFileRoute("/lab")({
  head: () =>
    pageHead(
      "AI Guide & Prompt Lab",
      "Explore AI ideas and prompt examples with a separate site guide. Original product execution and availability are not verified here.",
      { path: "/lab" },
    ),
  loader: async () => {
    try {
      return await getGuideStatus();
    } catch {
      return { enabled: false };
    }
  },
  component: Lab,
});
type Mode = "Explore" | "Red team" | "OODA" | "Long view" | "Draft post";
function Lab() {
  const ask = useServerFn(askGuide);
  const { enabled } = Route.useLoaderData();
  const [mode, setMode] = useState<Mode>("Explore");
  const [project, setProject] = useState<ProjectSlug | "all">("all");
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<{ role: string; text: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  async function send() {
    if (!enabled || pending || question.trim().length < 3) return;
    setPending(true);
    setError(null);
    const input = question.trim();
    try {
      const result = await ask({ data: { question: input, mode, project } });
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.text) {
        setMessages((m) => [
          ...m,
          { role: "user", text: input },
          { role: "assistant", text: result.text },
        ]);
        setQuestion("");
      }
    } catch {
      setError("The answer could not finish. Please try again later.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="container-page page-content">
      <div className="page-heading">
        <div className="eyebrow">A clearer next step</div>
        <h1>AI Lab: Ask. Think. Build.</h1>
        <p>
          A separate AI guide to the Juss & Co ecosystem. Explore an idea, challenge an assumption,
          or get a draft to review.
        </p>
      </div>
      <StudioPlayground aiEnabled={enabled} />
      <PeerRegistryPanel />
      <EditorialAuditPanel />
      <div className="lab-layout">
        <aside className="lab-sidebar">
          <h2>A different point of view.</h2>
          {(
            [
              { name: "Explore", icon: Sparkles },
              { name: "Red team", icon: ShieldCheck },
              { name: "OODA", icon: Compass },
              { name: "Long view", icon: Hourglass },
              { name: "Draft post", icon: FilePenLine },
            ] as const
          ).map((m) => (
            <Button
              key={m.name}
              className="lab-option"
              variant={mode === m.name ? "default" : "outline"}
              disabled={!enabled || pending}
              onClick={() => setMode(m.name)}
              aria-pressed={mode === m.name}
            >
              <m.icon />
              {m.name}
            </Button>
          ))}
          <label
            className="text-xs text-muted-foreground block w-full mt-5"
            htmlFor="project-focus"
          >
            Project focus
          </label>
          <select
            id="project-focus"
            className="search-input mt-2"
            value={project}
            disabled={!enabled || pending}
            onChange={(e) => {
              const value = e.target.value;
              if (value === "all" || projects.some((p) => p.slug === value))
                setProject(value as ProjectSlug | "all");
            }}
          >
            <option value="all">The ecosystem</option>
            {projects.map((p) => (
              <option value={p.slug} key={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </aside>
        <section className="chat-panel">
          <div className="chat-title">
            <Sparkles />
            <div>
              <h2>Juss & Co AI guide</h2>
              <p>{mode} · Advice, not an original project runtime</p>
            </div>
          </div>
          {!enabled && (
            <p className="detail-note mt-4" role="status">
              The AI guide is paused. Local examples and public source tools remain available.
            </p>
          )}
          {enabled && messages.length === 0 && (
            <div className="mt-7">
              <p className="text-sm text-muted-foreground">What are you curious about?</p>
              <div className="flex gap-2 flex-wrap mt-4">
                {[
                  "What does Founder Control Room do?",
                  "How do I write a better prompt?",
                  "What should a partner verify?",
                ].map((q) => (
                  <Button
                    variant="outline"
                    size="sm"
                    key={q}
                    disabled={pending}
                    onClick={() => setQuestion(q)}
                    className="h-auto whitespace-normal text-left py-2"
                  >
                    {q}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <div aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className="chat-message" data-role={m.role}>
                {m.text}
              </div>
            ))}
          </div>
          <form
            className="chat-compose"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <textarea
              aria-label="Ask the AI guide"
              placeholder={
                mode === "Draft post"
                  ? "What should the draft cover?"
                  : "Your question, in your own words…"
              }
              value={question}
              maxLength={2000}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={!enabled || pending}
            />
            <Button
              size="icon"
              type="submit"
              aria-label="Send question"
              disabled={!enabled || pending || question.trim().length < 3}
            >
              {pending ? <LoaderCircle className="animate-spin" /> : <Send />}
            </Button>
          </form>
          {pending && (
            <p className="text-xs text-muted-foreground mt-3" role="status">
              Thinking through your question…
            </p>
          )}
          {error && (
            <p className="error-note" role="alert">
              {error}
            </p>
          )}
          <p className="newsletter-disclosure mt-4">
            AI can be wrong. Check important facts. Drafts are not automatically published. No
            private systems are executed.
          </p>
        </section>
      </div>
    </div>
  );
}
