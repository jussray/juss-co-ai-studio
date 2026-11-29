type Source = {
  name: string;
  repo: string;
  observedAt: string | null;
  updates: readonly { sha: string; date: string | null }[];
};

export function prepareEditorial(source: Source, now = Date.now()) {
  const unavailable = {
    status: "unavailable" as const,
    reason: "Fresh public source evidence is unavailable.",
  };
  const observed = Date.parse(source.observedAt ?? "");
  if (!Number.isFinite(observed) || observed > now || now - observed > 24 * 60 * 60 * 1000)
    return unavailable;
  if (!/^[a-zA-Z0-9_-]+$/.test(source.repo)) return unavailable;
  const commits = [
    ...new Set(
      source.updates.filter((item) => /^[a-f0-9]{40}$/.test(item.sha)).map((item) => item.sha),
    ),
  ].slice(0, 5);
  if (!commits.length) return unavailable;
  const headline = `${source.name}: the public source trail`;
  const links = commits.map((sha) => `https://github.com/Jussray/${source.repo}/commit/${sha}`);
  const summary = `GitHub returned ${commits.length} public commit${commits.length === 1 ? "" : "s"} in the latest source sample, observed ${new Date(observed).toISOString()}. This is not proof of launch, readiness, or revenue.`;
  return {
    status: "draft" as const,
    headline,
    newsletter: `${headline}\n\n${summary}\n\nSources:\n${links.join("\n")}\n\nDraft — review before sharing.`,
    social: `${source.name} | ${summary}\n${links[0]}\nDraft — review before sharing.`,
    observedAt: new Date(observed).toISOString(),
  };
}
