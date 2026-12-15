import { describe, it, expect } from "vitest";
import { articles, projects, findProject } from "@/lib/content";
import { checkGossipGirlDraft } from "@/lib/sauce-guard";
import { selectPublicPortfolio } from "@/lib/portfolio";

describe("Existing Field Notes dispatch safety", () => {
  for (const article of articles) {
    it(`keeps ${article.slug} within zero-leakage editorial limits`, () => {
      const text = [
        article.description,
        ...article.sections.flatMap((s) => [s.title, s.text]),
      ].join("\n\n");
      const result = checkGossipGirlDraft({ title: article.title, text });
      expect(result.decision).toBe("passed");
      expect(result.counts.internalHits).toBe(0);
      expect(result.counts.unverifiedHits).toBe(0);
      expect(result.counts.readerMentions).toBeGreaterThanOrEqual(1);
    });
  }
});

describe("Public project boundary", () => {
  it("includes the original four and the approved additional portfolio", () => {
    expect(projects.map((p) => p.repo)).toEqual([
      "founder-control-room",
      "chief-ai-machine",
      "promptos",
      "solcontinuity",
      "Sekret-Bip",
      "Sekret-Bip-Parents",
      "sekret-bip-companions",
      "StoryEngine",
      "JussPay",
      "make-video-",
      "make-image",
    ]);
    expect(findProject("private-control")).toBeUndefined();
    expect(findProject("sekret-bip-bridge")).toBeUndefined();
  });
  it("keeps readiness distinct from source listing", () => {
    expect(projects.slice(0, 4).map((p) => p.status)).toEqual([
      "Building",
      "In progress",
      "Building",
      "Building",
    ]);
    expect(projects.slice(4).every((p) => p.status === "Source listed")).toBe(true);
  });
  it("returns only listed public repos and canonical safe source links", () => {
    const base = {
      language: null,
      stargazers_count: 0,
      pushed_at: "2026-11-26T12:00:00Z",
      open_issues_count: 3,
    };
    expect(
      selectPublicPortfolio([
        { ...base, name: "storyengine", private: false },
        { ...base, name: "JussPay", private: true },
        { ...base, name: "Sekret-Bip-Bridge", private: false },
      ]),
    ).toEqual([
      { ...base, name: "StoryEngine", html_url: "https://github.com/Jussray/StoryEngine" },
    ]);
  });
});
