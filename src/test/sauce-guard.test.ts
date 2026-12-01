import { describe, expect, it } from "vitest";
import { buildDraft, editorialCheck } from "@/lib/sauce-guard";
import { normalizePush, verifyGithubSignature } from "@/lib/github-webhook";
import { projects } from "@/lib/content";

const sha = "b".repeat(40);
const push = (over: object = {}) => ({
  ref: "refs/heads/main",
  repository: {
    name: "promptos",
    private: false,
    owner: { login: "Jussray" },
    default_branch: "main",
  },
  commits: [{ id: sha, timestamp: "2026-11-28T00:00:00Z", message: "add secret endpoint" }],
  ...over,
});

describe("sauce guard", () => {
  it("passes reader-first drafts for all four repos", () => {
    for (const p of projects.filter((p) => ["fcr", "chief", "promptos", "sol"].includes(p.slug)))
      expect(editorialCheck(buildDraft(p, 3, "2026-11-28T00:00:00Z").text).decision).toBe("passed");
  });
  it("withholds internal details and unverified claims", () => {
    expect(editorialCheck("You get our system prompt and API key").reasons).toContain(
      "internal_detail",
    );
    expect(editorialCheck("You will love it, launched with revenue").reasons).toContain(
      "unverified_claim",
    );
  });
  it.each(["#1 choice for you", "You get the #1 product", "Your (#1) choice", "You get #1!"])(
    "withholds unsupported ranking claims: %s",
    (claim) => {
      expect(editorialCheck(claim).reasons).toContain("unverified_claim");
    },
  );
  it.each(["You have #10 options", "Your #100 item", "You get updates"])(
    "does not mistake ordinary references for a #1 claim: %s",
    (text) => {
      expect(editorialCheck(text).decision).toBe("passed");
    },
  );
  it("drops commit messages when normalizing", () => {
    const r = normalizePush(push());
    expect(r.ok && JSON.stringify(r.updates)).not.toMatch(/secret/);
  });
  it("rejects non-allowlisted, private, or non-default-branch pushes", () => {
    expect(
      normalizePush(
        push({
          repository: {
            name: "other",
            private: false,
            owner: { login: "Jussray" },
            default_branch: "main",
          },
        }),
      ).ok,
    ).toBe(false);
    expect(
      normalizePush(
        push({
          repository: {
            name: "promptos",
            private: true,
            owner: { login: "Jussray" },
            default_branch: "main",
          },
        }),
      ).ok,
    ).toBe(false);
    expect(normalizePush(push({ ref: "refs/heads/dev" })).ok).toBe(false);
  });
  it("verifies GitHub signatures", async () => {
    // Known vector from GitHub docs
    expect(
      await verifyGithubSignature(
        "Hello, World!",
        "sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17",
        "It's a Secret to Everybody",
      ),
    ).toBe(true);
    expect(
      await verifyGithubSignature("Hello, World!", "sha256=00", "It's a Secret to Everybody"),
    ).toBe(false);
  });
});

import { decide as decideT, DEFAULT_SETTINGS as DS } from "@/lib/sauce-guard";
describe("editorial thresholds", () => {
  it("withholds any internal hit by default", () => {
    expect(decideT({ internalHits: 1, unverifiedHits: 0, readerMentions: 2 }, DS).decision).toBe(
      "withheld",
    );
  });
  it("loosening internal threshold changes the decision", () => {
    expect(
      decideT(
        { internalHits: 1, unverifiedHits: 0, readerMentions: 2 },
        { ...DS, maxInternalHits: 1 },
      ).decision,
    ).toBe("passed");
  });
  it("requires the minimum reader mentions", () => {
    expect(
      decideT(
        { internalHits: 0, unverifiedHits: 0, readerMentions: 1 },
        { ...DS, minReaderMentions: 2 },
      ).reasons,
    ).toContain("no_reader_value");
  });
});
