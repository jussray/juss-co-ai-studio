import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { askGuide } from "@/lib/ai.functions";
import { demoModes, runStudioDemo, scenarios, type DemoMode } from "@/lib/studio-demo";

const labels: Record<DemoMode, string> = {
  promptos: "PromptOS — instruction design",
  chief: "Chief AI Machine — decision proposal",
  sol: "SolContinuity — synthetic failover",
};
const examples: Record<DemoMode, string> = {
  promptos: "Write a plain-English welcome email for founders trying a new planning tool.",
  chief: "Compare starting with a small pilot or a full launch for a new customer-support tool.",
  sol: "healthy",
};

export function PromptSandbox({
  includeSol = false,
  aiEnabled = false,
}: {
  includeSol?: boolean;
  aiEnabled?: boolean;
}) {
  const hydrated = useHydrated();
  const ask = useServerFn(askGuide);
  const answer = useMutation({
    mutationFn: (question: string) =>
      ask({
        data: {
          question,
          mode: mode === "chief" ? "OODA" : "Explore",
          project: mode === "chief" ? "chief" : "promptos",
        },
      }),
  });
  const [mode, setMode] = useState<DemoMode>("promptos");
  const [input, setInput] = useState("");
  const [scenario, setScenario] = useState("healthy");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  return (
    <section className="chat-panel min-w-0" aria-label="Prompt sandbox">
      <div className="eyebrow">Try it · No account needed</div>
      <h2 className="section-title">A clearer prompt starts here.</h2>
      <p className="intro-copy">
        Original, generic templates inspired by instruction design and decision review. These local
        examples are not the founder’s proprietary prompts or connected product runtimes.
      </p>
      <label className="block mt-5" htmlFor="demo-mode">
        Choose a demonstration
      </label>
      <select
        id="demo-mode"
        className="search-input mt-2"
        value={mode}
        disabled={answer.isPending}
        onChange={(event) => {
          const value = event.target.value;
          if (
            !demoModes.some((candidate) => candidate === value) ||
            (!includeSol && value === "sol")
          )
            return;
          setMode(value as DemoMode);
          setInput("");
          setOutput("");
          setError("");
          answer.reset();
        }}
      >
        {demoModes
          .filter((value) => includeSol || value !== "sol")
          .map((value) => (
            <option key={value} value={value}>
              {labels[value]}
            </option>
          ))}
      </select>
      <form
        className="mt-5 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          try {
            setOutput(runStudioDemo(mode, mode === "sol" ? scenario : input).output);
            setError("");
          } catch (failure) {
            setError(failure instanceof Error ? failure.message : "Please check your example.");
          }
        }}
      >
        {mode === "sol" ? (
          <label className="block space-y-2">
            Synthetic route state
            <select
              className="search-input"
              value={scenario}
              onChange={(event) => {
                setScenario(event.target.value);
                setOutput("");
              }}
            >
              {scenarios.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <label className="block space-y-2">
              Example task (no private data)
              <textarea
                className="search-input min-h-32"
                value={input}
                maxLength={600}
                disabled={answer.isPending}
                onChange={(event) => {
                  setInput(event.target.value);
                  setOutput("");
                  setError("");
                  answer.reset();
                }}
                placeholder="Describe a task or a decision you want to think through."
              />
            </label>
            <div className="flex justify-between gap-3 text-xs text-muted-foreground">
              <span>
                Local preview stays here. AI answers send the prepared prompt to the guide.
              </span>
              <span>{input.length}/600</span>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={!hydrated || answer.isPending}
              onClick={() => {
                setInput(examples[mode]);
                setOutput("");
                setError("");
                answer.reset();
              }}
            >
              Use an example
            </Button>
          </>
        )}
        <div>
          <Button type="submit" disabled={answer.isPending || (mode !== "sol" && !input.trim())}>
            Run local example
          </Button>
        </div>
      </form>
      <div aria-live="polite">
        {output && (
          <div className="mt-6 space-y-3">
            <h3>Prepared prompt · local template</h3>
            <pre className="chat-message whitespace-pre-wrap break-words">{output}</pre>
            <p className="text-sm text-muted-foreground">
              Select and copy this template to adapt it in your own AI tool. This is not an
              AI-generated answer.
            </p>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="error-note">
          {error}
        </p>
      )}
      {mode !== "sol" && (
        <div className="mt-6 space-y-3 border-t border-border pt-5">
          <h3>Optional AI answer · separate site guide</h3>
          <p className="text-sm text-muted-foreground">
            Only this action sends the prepared prompt to AI. It does not connect to PromptOS or
            Chief, execute tools, or save a conversation to the site. AI can be wrong; check
            important facts.
          </p>
          {!aiEnabled && (
            <p role="status" className="detail-note">
              AI answers are paused by the site’s approval controls. Local previews are available.
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={!aiEnabled || !output || answer.isPending}
            onClick={() => answer.mutate(output)}
          >
            {answer.isPending ? "Preparing AI answer…" : "Generate AI answer"}
          </Button>
          {answer.isPending && (
            <p role="status">The separate AI guide is thinking through your prompt…</p>
          )}
          {(answer.isError || answer.data?.error) && (
            <p role="alert" className="error-note">
              {answer.data?.error ?? "The AI answer could not finish. Your prompt is still here."}
            </p>
          )}
          {answer.data?.text && (
            <div aria-live="polite">
              <h3>AI-generated answer · review before use</h3>
              <p className="chat-message">{answer.data.text}</p>
            </div>
          )}
        </div>
      )}
      <p className="newsletter-disclosure mt-5">
        No code execution, account access, or original-runtime actions. Local previews make no model
        calls.
      </p>
    </section>
  );
}
