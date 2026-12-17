import { projects } from "../../src/lib/content.ts";

// Editorial allowlist, not an inventory of repositories or a launch attestation.
// Identity source: jussray/jussray@1acdf3130266c37a69e0f68e42267ae8a162717f
// site/data/portfolio.json, site/data/worlds.json and site/assets/home-ecosystem.mjs.
// Keep existing Notes URLs. A public listing does not authorize a source link.
const additional = [
  [
    "think-tank",
    "Think Tank",
    "Turns rough ideas into structured, challenged idea records.",
    "THINK-TANK",
  ],
  [
    "truth-weaver",
    "Truth Weaver Counsel",
    "An educational project for understanding legal notices and organizing case materials.",
    "truth-weaver",
  ],
  [
    "truth-compass",
    "Truth Compass",
    "Tracks claims, evidence and observed release versions separately.",
  ],
  [
    "exact-match-engine",
    "Exact Match Engine",
    "Compares claimed state with observed evidence and records gaps.",
    "exact-match-engine",
  ],
  [
    "living-truth",
    "Living Truth",
    "A standalone truth and evidence product candidate.",
    "Living-Truth",
  ],
  ["proof-core", "Proof Core", "A prototype for proof and reconciliation."],
  [
    "sleepwealth-agent",
    "SleepWealth Agent",
    "Research into how automated strategies can be tested with explicit risk controls.",
    "SleepWealth-Agent",
  ],
  [
    "juss-beautiful-hair",
    "Juss Beautiful Hair",
    "A hair-commerce brand with its own online storefront.",
    "jussbeautifulhair-site",
  ],
  ["bip-jr", "Bip Jr", "A younger-family experience within the Se’kret Bip world."],
  ["untold-stories", "Untold Stories", "A story-led commerce project."],
  ["sweats", "SWEATS", "A soft-luxury athleisure brand project."],
  [
    "alexa-commerce-engine",
    "Alexa Commerce Engine",
    "A shopping assistant project built around ranking options and handing off to Amazon.",
    "alexa-commerce-engine-",
  ],
  [
    "sync-party",
    "SYNC Party",
    "A multiplayer party game project centered on shared rounds and replay.",
    "sync-party-game",
  ],
  [
    "ayure",
    "AYURE",
    "An intent-first property network project for finding places, people, services and opportunities.",
    "Ayure",
  ],
  [
    "solwealth",
    "Solwealth",
    "An experimental learning agent explored in a Solana development lab.",
    "SolWealth-Meteora-",
  ],
  [
    "moodboard",
    "Mood Board",
    "Turns visual inspiration into design briefs and interactive mockups.",
  ],
  [
    "visual-makeover",
    "Visual Makeover",
    "Explores website redesigns and reviewable makeover proposals.",
  ],
  ["lumora", "LUMORA", "A game preview featured in the Juss & Co Game Hub."],
  ["chatquest", "ChatQuest", "A game prototype featured in the Juss & Co Game Hub."],
  ["bip-and-seek", "Bip & Seek", "A game in development in the Juss & Co Game Hub."],
  ["jungle-jinx", "Jungle Jinx", "A game in development in the Juss & Co Game Hub."],
  ["last-laugh", "Last Laugh", "A prototype listed in the Juss & Co Game Hub."],
  [
    "sekret-bip-gov",
    "Se’kret Bip for Institutions",
    "A Se’kret Bip project for youth-serving institutions.",
    "Sekret-Bip-Gov",
  ],
  ["medusa", "Medusa", "A Juss & Co developer tooling project.", "medusa"],
  ["aegis", "Aegis", "A Juss & Co developer tooling project.", "aegis"],
  ["sarissa", "Sarissa", "A project in the Juss & Co technology portfolio.", "sarissa"],
  ["bleeding-ink", "Bleeding Ink", "A prelaunch website project.", "Bleeding-Ink"],
  [
    "entitled",
    "Entitled",
    "A project that compares case evidence with a ruleset and identifies missing information.",
    "Entitled",
  ],
  [
    "signal-loop",
    "SignalLoop",
    "A founder content project that organizes signals, experiments and measured results.",
    "signal-loop",
  ],
  [
    "im-in-yo-city",
    "I’m In Yo City: Philly After Dark",
    "A browser game set in a fictional Philadelphia-inspired neighborhood.",
    "ImInYoCity",
  ],
  [
    "juss-protect-me",
    "Juss Protect Me",
    "A personal cybersecurity project for people, devices and families.",
    "juss-protect-me",
  ],
  [
    "juss-protect-me-2",
    "Juss Protect Me: Model Two",
    "A separate developer guardrail project for coding agents and repository changes.",
    "juss-protect-me-2",
  ],
].map(([slug, name, description, repo = null]) => ({
  slug,
  name,
  description,
  repo,
  status: repo ? "Source listed" : "Portfolio listing",
  purpose: repo
    ? "Follow the project through its public source."
    : "This project is listed in the public Juss & Co portfolio.",
}));

export const publicPortfolio = [...projects, ...additional];
