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

/** Original reader-first tech dispatch: only approved catalog copy and public update counts. */
export function buildGossipGirlDraft(
  project: Project,
  commitCount: number,
  observedAt: string,
  evidence: "delivery" | "rolling-24-hour-sample" = "delivery",
) {
  const day = observedAt.slice(0, 10);
  const sample = evidence === "rolling-24-hour-sample";
  const title = `${project.name}: ${sample ? "Public activity note" : "The work behind the story"}`;
  const paragraphs = [
    sample
      ? `A little news from the workshop: in the 24 hours ending ${observedAt}, our sample found ${commitCount} public commit${commitCount === 1 ? "" : "s"} for ${project.name}.`
      : `A little news from the workshop: on ${day}, ${commitCount} public update${commitCount === 1 ? "" : "s"} landed for ${project.name}.`,
    project.description,
    sample
      ? "This tells us there was activity. It does not tell us what changed for you. A story needs a verified reader-facing change."
      : `What this means for you: ${project.purpose}`,
    `Follow the ${project.name} story at Juss & Co. Ideas are a beginning; evidence gives you a clearer picture of progress. Availability and readiness remain separate milestones.`,
    "XOXO, Notes Desk.",
  ];
  return {
    title,
    text: paragraphs.join("\n\n"),
    html: paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join(""),
  };
}

export type EditorialSettings = {
  minReaderMentions: number;
  maxInternalHits: number;
  maxUnverifiedHits: number;
};
export const DEFAULT_SETTINGS: EditorialSettings = {
  minReaderMentions: 1,
  maxInternalHits: 0,
  maxUnverifiedHits: 0,
};
export type CheckCounts = { internalHits: number; unverifiedHits: number; readerMentions: number };

const count = (re: RegExp, text: string) =>
  (text.match(new RegExp(re.source, re.flags.replace("g", "") + "g")) ?? []).length;

/** Counts only; never stores or returns the text. */
export function measure(text: string): CheckCounts {
  return {
    internalHits: count(INTERNAL, text),
    unverifiedHits: count(UNVERIFIED, text),
    readerMentions: count(VALUE, text),
  };
}

export function decide(c: CheckCounts, s: EditorialSettings = DEFAULT_SETTINGS) {
  const reasons: string[] = [];
  if (c.internalHits > s.maxInternalHits) reasons.push("internal_detail");
  if (c.unverifiedHits > s.maxUnverifiedHits) reasons.push("unverified_claim");
  if (c.readerMentions < s.minReaderMentions) reasons.push("no_reader_value");
  return reasons.length
    ? { decision: "withheld" as const, reasons }
    : {
        decision: "passed" as const,
        reasons: ["reader_value", "verified_claims_only", "no_internal_detail"],
      };
}

export function editorialCheck(text: string, s: EditorialSettings = DEFAULT_SETTINGS) {
  const counts = measure(text);
  return { ...decide(counts, s), counts };
}

/** The dispatch lane must never relax disclosure or claim restrictions. */
export function checkGossipGirlDraft(
  draft: { title: string; text: string },
  settings: EditorialSettings = DEFAULT_SETTINGS,
) {
  return editorialCheck(`${draft.title}\n\n${draft.text}`, {
    ...settings,
    minReaderMentions: Math.max(1, settings.minReaderMentions),
    maxInternalHits: 0,
    maxUnverifiedHits: 0,
  });
}

function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}
