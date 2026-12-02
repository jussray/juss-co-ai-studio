import { useState } from "react";
import { collaborationOptions, prepareCollaboration } from "@/lib/collaboration";
import { Button } from "@/components/ui/button";
import { buildDiagnostic, runStudioDemo, scenarios, type DemoMode } from "@/lib/studio-demo";

const names: Record<DemoMode, string> = {
  promptos: "PromptOS — instruction design",
  chief: "Chief AI Machine — decision proposal",
  sol: "SolContinuity — synthetic failover",
};

export function StudioPlayground() {
  const [mode, setMode] = useState<DemoMode>("promptos");
  const [input, setInput] = useState("");
  const [scenario, setScenario] = useState("healthy");
  const [output, setOutput] = useState("");
  const [goal, setGoal] = useState("new-build");
  const [stage, setStage] = useState("planning");
  const [evidence, setEvidence] = useState("unknown");
  const [diagnostic, setDiagnostic] = useState("");
  const [collaboration, setCollaboration] = useState("research");
  const [brief, setBrief] = useState("");

  return (
    <section className="section" aria-labelledby="studio-playground-title">
      <div className="eyebrow">The experiment desk</div>
      <h2 className="section-title" id="studio-playground-title">
        Try a concept. See the boundaries.
      </h2>
      <p className="intro-copy">
        These independent, browser-local examples demonstrate concepts, not the original product
        runtimes. No model calls, account access, submissions, or provider actions occur here.
      </p>
      <div id="collaborate" className="chat-panel mb-6">
        <h3>Explore a collaboration</h3>
        <p className="intro-copy">
          Prepare a local brief for research, integration, creative work or product feedback.
          Submissions are not open yet. No contact details are collected.
        </p>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setBrief(prepareCollaboration(collaboration).summary);
          }}
        >
          <label className="block" htmlFor="collaboration-type">
            Collaboration type
          </label>
          <select
            className="search-input"
            id="collaboration-type"
            value={collaboration}
            onChange={(e) => {
              setCollaboration(e.target.value);
              setBrief("");
            }}
          >
            {collaborationOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <Button type="submit">Prepare collaboration brief</Button>
        </form>
        <div aria-live="polite">
          {brief && <pre className="chat-message whitespace-pre-wrap break-words">{brief}</pre>}
        </div>
      </div>
      <div className="project-detail-grid">
        <div className="chat-panel">
          <h3>Interactive sandbox</h3>
          <label className="block mt-4" htmlFor="demo-mode">
            Choose a demonstration
          </label>
          <select
            className="search-input mt-2"
            id="demo-mode"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as DemoMode);
              setOutput("");
              setInput("");
            }}
          >
            {Object.entries(names).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setOutput(runStudioDemo(mode, mode === "sol" ? scenario : input).output);
            }}
          >
            {mode === "sol" ? (
              <>
                <label className="block" htmlFor="demo-scenario">
                  Synthetic route state
                </label>
                <select
                  className="search-input"
                  id="demo-scenario"
                  value={scenario}
                  onChange={(e) => {
                    setScenario(e.target.value);
                    setOutput("");
                  }}
                >
                  {scenarios.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <label className="block" htmlFor="demo-input">
                  Example task (no private data)
                </label>
                <textarea
                  className="search-input w-full min-h-24"
                  id="demo-input"
                  maxLength={600}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setOutput("");
                  }}
                />
              </>
            )}
            <Button type="submit" disabled={mode !== "sol" && !input.trim()}>
              Run local example
            </Button>
          </form>
          <div aria-live="polite">
            {output && <pre className="chat-message whitespace-pre-wrap break-words">{output}</pre>}
          </div>
          <p className="newsletter-disclosure mt-4">
            Local demonstration only. Each product remains a standalone peer.
          </p>
        </div>
        <div className="chat-panel">
          <h3>Build diagnostic</h3>
          <p className="intro-copy">
            Prepare a private draft before requesting a conversation. No personal information is
            needed.
          </p>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setDiagnostic(buildDiagnostic(goal, evidence, stage).summary);
            }}
          >
            <label className="block" htmlFor="diagnostic-goal">
              What do you need?
            </label>
            <select
              className="search-input"
              id="diagnostic-goal"
              value={goal}
              onChange={(e) => {
                setGoal(e.target.value);
                setDiagnostic("");
              }}
            >
              <option value="new-build">New build</option>
              <option value="integration">Integration</option>
              <option value="repair">Repair</option>
            </select>
            <label className="block" htmlFor="diagnostic-stage">
              Current stage
            </label>
            <select
              className="search-input"
              id="diagnostic-stage"
              value={stage}
              onChange={(e) => {
                setStage(e.target.value);
                setDiagnostic("");
              }}
            >
              <option value="planning">Planning</option>
              <option value="prototype">Prototype</option>
              <option value="production">Production</option>
            </select>
            <label className="block" htmlFor="diagnostic-evidence">
              Available evidence
            </label>
            <select
              className="search-input"
              id="diagnostic-evidence"
              value={evidence}
              onChange={(e) => {
                setEvidence(e.target.value);
                setDiagnostic("");
              }}
            >
              <option value="unknown">Not yet known</option>
              <option value="source">Source code</option>
              <option value="runtime">Runtime evidence</option>
            </select>
            <Button type="submit">Prepare diagnostic</Button>
          </form>
          <div aria-live="polite">
            {diagnostic && (
              <pre className="chat-message whitespace-pre-wrap break-words">{diagnostic}</pre>
            )}
          </div>
          <p className="newsletter-disclosure mt-4">
            Not a submitted inquiry or a readiness assessment. Saved intake is not connected.
          </p>
        </div>
      </div>
    </section>
  );
}
