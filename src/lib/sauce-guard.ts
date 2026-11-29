/** Reader-first Ghost draft builder plus the editorial check ("sauce guard"). */
type Project = { name: string; slug: string; description: string; purpose: string };

// Internal mechanics we never describe publicly.
const INTERNAL =
  /\b(api[ _-]?keys?|secrets?|tokens?|credentials?|endpoints?|webhooks?|schema|database|prompt templates?|system prompts?|source code|internal|proprietary|architecture|stack trace|env(ironment)? var|commit message|[a-f0-9]{40}|github\.com\/[^\s"]+\/commit)\b/i;
// Claims we cannot verify from public commit evidence.
const UNVERIFIED =
  /\b(launch(ed)?|live now|production[- ]ready|revenue|customers? (are|love)|guarantee[sd]?|best in class|fully (secure|compliant)|certified|investors? (have|backed))\b|#1\b/i;
const VALUE = /\b(you|your)\b/i;

export function buildDraft(project: Project, commitCount: number, observedAt: string) {
  const day = observedAt.slice(0, 10);
  const title = `${project.name}: what's taking shape`;
  const paragraphs = [
    `${project.description}`,
    `What it means for you: ${project.purpose}`,
    `On ${day}, ${commitCount} new public update${commitCount === 1 ? "" : "s"} landed. The details stay in the workshop; the direction is what matters.`,
    `Want early looks as it grows? Follow the ${project.name} page at Juss & Co.`,
  ];
  return {
    title,
    text: paragraphs.join("\n\n"),
    html: paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join(""),
  };
}

export function editorialCheck(text: string) {
  const reasons: string[] = [];
  if (INTERNAL.test(text)) reasons.push("internal_detail");
  if (UNVERIFIED.test(text)) reasons.push("unverified_claim");
  if (!VALUE.test(text)) reasons.push("no_reader_value");
  return reasons.length
    ? { decision: "withheld" as const, reasons }
    : {
        decision: "passed" as const,
        reasons: ["reader_value", "verified_claims_only", "no_internal_detail"],
      };
}

function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}
