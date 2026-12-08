export const projects = [
  {
    slug: "fcr",
    name: "Founder Control Room",
    repo: "founder-control-room",
    code: "FCR",
    description: "One place for founder missions, approvals, and change proposals.",
    status: "Building",
    purpose: "Organize the work. Review a change. Decide what happens next.",
    homepage: null,
  },
  {
    slug: "chief",
    name: "Chief AI Machine",
    repo: "chief-ai-machine",
    code: "CHIEF",
    description: "A standalone executive intelligence and capability-orchestration product.",
    status: "In progress",
    purpose:
      "Reason through decisions and prepare recommendations; execution authority remains separate.",
    homepage: null,
  },
  {
    slug: "promptos",
    name: "PromptOS",
    repo: "promptos",
    code: "PROMPTOS",
    description: "A standalone governed prompt, skill, and instruction system.",
    status: "Building",
    purpose: "Structure intent, constraints, reusable instructions and reviewable workflows.",
    homepage: "https://www.promptos.jussco.company",
  },
  {
    slug: "sol",
    name: "SolContinuity",
    repo: "solcontinuity",
    code: "SOL",
    description: "Application continuity and resilience tooling for multi-provider infrastructure.",
    status: "Building",
    purpose:
      "Explore route diversity, failover and recovery concepts. Original runtime capabilities are not independently verified here.",
    homepage: null,
  },
  {
    slug: "sekret-bip",
    name: "Se’kret Bip",
    repo: "Sekret-Bip",
    code: "BIP",
    description: "A teen emotional wellness and creative expression project.",
    status: "Source listed",
    purpose:
      "Explore its public source. Launch and safety readiness are not established by repository activity.",
    homepage: null,
  },
  {
    slug: "sekret-bip-parents",
    name: "Se’kret Bip Parents",
    repo: "Sekret-Bip-Parents",
    code: "PARENTS",
    description: "The parent-facing project in the Se’kret Bip ecosystem.",
    status: "Source listed",
    purpose:
      "Follow public development of the parent experience; private family data is not part of this showcase.",
    homepage: null,
  },
  {
    slug: "sekret-bip-companions",
    name: "Se’kret Bip Companions",
    repo: "sekret-bip-companions",
    code: "COMPANIONS",
    description: "The companion project in the Se’kret Bip ecosystem.",
    status: "Source listed",
    purpose: "Explore the public companion source. Runtime availability is not verified here.",
    homepage: null,
  },
  {
    slug: "storyengine",
    name: "StoryEngine",
    repo: "StoryEngine",
    code: "STORY",
    description: "A creative storytelling project.",
    status: "Source listed",
    purpose:
      "Follow public development of storytelling tools; available features are not independently verified here.",
    homepage: null,
  },
  {
    slug: "jusspay",
    name: "JussPay",
    repo: "JussPay",
    code: "PAY",
    description: "The Juss & Co payment infrastructure project.",
    status: "Source listed",
    purpose:
      "Follow public engineering activity. This showcase is not a checkout or proof of payment readiness.",
    homepage: null,
  },
  {
    slug: "make-video",
    name: "Make Video",
    repo: "make-video-",
    code: "VIDEO",
    description: "A video creation project in the Juss & Co portfolio.",
    status: "Source listed",
    purpose: "Explore the public source without assuming rendering or production availability.",
    homepage: null,
  },
  {
    slug: "make-image",
    name: "Make Image",
    repo: "make-image",
    code: "IMAGE",
    description: "An image creation project in the Juss & Co portfolio.",
    status: "Source listed",
    purpose: "Explore the public source without assuming generation or production availability.",
    homepage: null,
  },
] as const;
export type ProjectSlug = (typeof projects)[number]["slug"];
export function findProject(slug: string) {
  return projects.find((p) => p.slug === slug);
}
export const articles = [
  {
    slug: "from-thought-to-living-work",
    title: "From a thought to a living work.",
    category: "Build notes",
    description: "A look inside the original four featured AI builds.",
    read: "4 min read",
    art: 0,
    sections: [
      {
        title: "Ideas need somewhere to go.",
        text: "Juss & Co builds creative technology, AI systems, brands, and experiences. This journal follows that work in plain words: what an idea is, what is being built, and what still needs proof.",
      },
      {
        title: "The original four builds. Different jobs.",
        text: "Founder Control Room brings missions, approvals, and proposed changes together. Chief AI Machine focuses on executive intelligence. PromptOS governs instructions and workflows. SolContinuity focuses on resilience and recovery. Each has a separate purpose and a separate build status.",
      },
      {
        title: "A commit is not a launch.",
        text: "Public GitHub activity shows that code changed. It does not prove a product is live, safe, or ready for customers. We keep those facts separate. You can inspect the repositories, follow the updates, and ask better questions before trusting a claim.",
      },
      {
        title: "Build with us.",
        text: "If you are a curious reader, a potential customer, a partner, or an investor, start with the projects. See the source. Follow the work. For conversations about collaboration, visit the main Juss & Co site.",
      },
    ],
  },
  {
    slug: "better-prompts-less-guesswork",
    title: "Better prompts. Less guesswork.",
    category: "AI, made simple",
    description: "Good AI work starts with a clear question—not a magic word.",
    read: "3 min read",
    art: 1,
    sections: [
      {
        title: "Say what you need.",
        text: "A prompt is a request you give an AI. A good request says what you want, who it is for, what information matters, and what the answer should look like. “Write a clear product summary for a first-time visitor” is a better starting point than “make this amazing.”",
      },
      {
        title: "Give it facts. Ask it to check.",
        text: "Add source material. Ask the AI to separate facts from guesses. Then ask what could be wrong. That second view can find a weak assumption before it turns into a bigger mistake. It is not a guarantee of accuracy; verify important claims yourself.",
      },
      {
        title: "Keep what works.",
        text: "PromptOS is Jussray’s prompt library. A library gives you a useful starting point instead of a blank page. Reusing a prompt still means checking that it fits the new task, the new evidence, and the person reading the result.",
      },
      {
        title: "There is no magic mode.",
        text: "Labels like “godmode” or “ultrathink” do not grant an AI access, special powers, or perfect reasoning. Useful progress comes from clear goals, source checks, critical review, and a human decision when the stakes are high.",
      },
    ],
  },
  {
    slug: "building-in-public-with-proof",
    title: "Build in public. Show the proof.",
    category: "Founder thinking",
    description: "Why honest build updates matter more than big promises.",
    read: "3 min read",
    art: 2,
    sections: [
      {
        title: "Show the work, not just the vision.",
        text: "A vision gives a project direction. Evidence helps other people judge its progress. A public repository, a working demo, a test result, and an honest limitation each tell a different part of the story.",
      },
      {
        title: "What partners need to see.",
        text: "Partners need to understand what a product does, who it serves, and where help is needed. Investors need evidence behind the story, not a headline that implies proven revenue, adoption, or safety without support. This site does not claim those results.",
      },
      {
        title: "Keep the next step small.",
        text: "A useful build update can be short: what changed, why it matters, and what remains unverified. That makes it easier for readers to follow the project and easier for builders to see the next decision.",
      },
      {
        title: "Follow the public trail.",
        text: "Explore the featured projects and the latest public source updates. For the wider ecosystem and ways to get in touch, visit jussco.company.",
      },
    ],
  },
];
export function findArticle(slug: string) {
  return articles.find((a) => a.slug === slug);
}
export const notesOrigin = "https://notes.jussco.company";

export function pageHead(
  title: string,
  description: string,
  options: { type?: "website" | "article"; path?: string; image?: string; noindex?: boolean } = {},
) {
  const url = options.path ? `${notesOrigin}${options.path}` : undefined;
  const image = options.image ? `${notesOrigin}${options.image}` : undefined;
  return {
    meta: [
      { title: `${title} | Juss & Co` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | Juss & Co` },
      { property: "og:description", content: description },
      { property: "og:type", content: options.type ?? "website" },
      { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
      ...(url ? [{ property: "og:url", content: url }] : []),
      ...(image
        ? [
            { property: "og:image", content: image },
            { name: "twitter:image", content: image },
          ]
        : []),
      ...(options.noindex ? [{ name: "robots", content: "noindex" }] : []),
    ],
    links: url ? [{ rel: "canonical", href: url }] : [],
  };
}
