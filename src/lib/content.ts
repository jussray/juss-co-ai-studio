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
    "slug": "from-thought-to-living-work",
    "title": "Spotted in the Workshop: Ideas Taking Shape.",
    "category": "Field Notes Dispatch",
    "description": "Four founder-built projects. Different jobs. A clearer story for you.",
    "read": "3 min read",
    "art": 0,
    "sections": [
      {
        "title": "Spotted: Juss at the workbench.",
        "text": "Jussray built Founder Control Room, Chief AI Machine, PromptOS, and SolContinuity. Four different projects, not one mystery machine. Here is the short version so you can find the work that matters to you."
      },
      {
        "title": "Different jobs. One thoughtful direction.",
        "text": "Founder Control Room brings missions, approvals, and proposed changes together. Chief AI Machine focuses on executive intelligence. PromptOS helps structure instructions. SolContinuity explores resilience and recovery. Each project has its own purpose and progress to assess."
      },
      {
        "title": "A little less rumor. A little more evidence.",
        "text": "Public GitHub activity shows that code changed. It does not prove a product is available, safe, or ready for your business. A useful story keeps those milestones separate and tells you what still needs checking."
      },
      {
        "title": "Your next move.",
        "text": "Explore the project pages, try a local prompt preview, or share a custom-build inquiry. Start with the problem you want to solve. You know you love the build. XOXO, Juss & Co."
      }
    ]
  },
  {
    "slug": "better-prompts-less-guesswork",
    "title": "The Prompt Confessional: Clarity Beats Magic Words.",
    "category": "Field Notes Dispatch",
    "description": "A useful request starts with your goal, your facts, and a check.",
    "read": "3 min read",
    "art": 1,
    "sections": [
      {
        "title": "Spotted: a very vague request.",
        "text": "“Make this amazing” sounds glamorous. It gives you very little to judge. Tell the AI what you need, who the answer is for, and what a useful result should look like."
      },
      {
        "title": "Bring facts to the conversation.",
        "text": "Give the AI relevant source material. Ask it to separate facts from guesses and explain what needs checking. You still need to verify important claims yourself; a confident answer is not evidence."
      },
      {
        "title": "Try the idea before trusting the answer.",
        "text": "On this site, you can prepare a local PromptOS or Chief-style prompt preview. These are demonstrations, not the founder’s original systems. Optional AI answers come from the separate site guide and remain subject to its approval controls."
      },
      {
        "title": "No magic handshake required.",
        "text": "Labels like “godmode” and “ultrathink” do not grant special access or perfect reasoning. Clear goals, good evidence, and human review give you a better starting point. You know you love the build. XOXO, Juss & Co."
      }
    ]
  },
  {
    "slug": "building-in-public-with-proof",
    "title": "Receipts Over Rumors: Follow the Evidence.",
    "category": "Field Notes Dispatch",
    "description": "What changed, why it matters to you, and what remains unverified.",
    "read": "3 min read",
    "art": 2,
    "sections": [
      {
        "title": "Spotted: a headline without a receipt.",
        "text": "A big vision can catch your eye. Evidence helps you decide whether to trust the story. A public repository, a working demonstration, and a test result each answer a different question."
      },
      {
        "title": "Ask the questions that matter.",
        "text": "If you are considering a partnership or a custom build, ask who the work helps, what has been checked, and what remains uncertain. Public activity alone cannot tell you whether a product is ready for your needs."
      },
      {
        "title": "Keep the update small and useful.",
        "text": "A good Field Notes dispatch tells you what changed, why it matters, and which claims still need evidence. Jussray’s project work stays distinct from this site’s previews. Reader-facing progress is the story; the workshop keeps its own counsel."
      },
      {
        "title": "Follow the trail.",
        "text": "Explore the projects, read the next Field Notes dispatch, or send a custom-build inquiry. For the wider Juss & Co world, visit jussco.company. You know you love the build. XOXO, Juss & Co."
      }
    ]
  }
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
