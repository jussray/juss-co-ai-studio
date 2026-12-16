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
    title: "Spotted in the Workshop: Four Projects, One Very Busy Founder.",
    category: "Field Notes Dispatch",
    description:
      "Four founder-built projects, four very different jobs, and the one question you should be asking.",
    read: "3 min read",
    art: 0,
    sections: [
      {
        title: "Spotted: Juss at the workbench. Again.",
        text: "Hello, Field Notes readers. Your one and only source into the scandalous lives of Juss & Co’s projects. Word on the street is that Jussray has been juggling not one, not two, but four builds: Founder Control Room, Chief AI Machine, PromptOS, and SolContinuity. Four projects, not one mystery machine. Let’s make the introductions so you know who to watch.",
      },
      {
        title: "Meet the cast.",
        text: "Founder Control Room is the organized one: missions, approvals, and proposed changes, all in one place. Chief AI Machine is the strategist, focused on executive intelligence and preparing recommendations. PromptOS is the perfectionist, giving instructions a structure you can review. And SolContinuity? The one with a plan B for everything, exploring resilience and recovery. Different personalities, one thoughtful direction.",
      },
      {
        title: "Rumor has it… but where are the receipts?",
        text: "A flurry of public GitHub activity always gets tongues wagging. But here’s what the gossip columns won’t tell you: a busy repository shows that code changed. It does not prove a product is available, safe, or ready for your business. We keep those milestones separate, and so should you.",
      },
      {
        title: "Your move, darling.",
        text: "Explore the project pages, try a local prompt preview, or send a custom-build inquiry. Start with the problem you want solved, and let the work earn your trust. You know you love the build. XOXO, Juss & Co.",
      },
    ],
  },
  {
    slug: "better-prompts-less-guesswork",
    title: "The Prompt Confessional: Magic Words Won’t Save You.",
    category: "Field Notes Dispatch",
    description:
      "Vague requests are so last season. What a good one looks like, and why your AI will thank you.",
    read: "3 min read",
    art: 1,
    sections: [
      {
        title: "Spotted: a very vague request, looking lost.",
        text: "“Make this amazing.” Oh, honey. It sounds glamorous, but it gives the AI nothing to work with and you nothing to judge. Tell it what you need, who the answer is for, and what a useful result looks like. Clarity is the new couture.",
      },
      {
        title: "Bring the facts. Leave the drama.",
        text: "Give the AI the source material that matters. Ask it to separate facts from guesses and to flag what needs checking. And remember: a confident answer is not evidence. You still verify the important claims yourself.",
      },
      {
        title: "Try before you trust.",
        text: "Curious? On this site you can prepare a local PromptOS or Chief-style prompt preview. Just so we’re clear, these are demonstrations, not the founder’s original systems. Optional AI answers come from the separate site guide and stay subject to its approval controls.",
      },
      {
        title: "No magic handshake required.",
        text: "Whispers of “godmode” and “ultrathink” make for a juicy rumor, but those labels don’t unlock special access or perfect reasoning. Clear goals, good evidence, and human review are what actually get you somewhere. You know you love the build. XOXO, Juss & Co.",
      },
    ],
  },
  {
    slug: "building-in-public-with-proof",
    title: "Receipts Over Rumors: How to Read Between the Commits.",
    category: "Field Notes Dispatch",
    description:
      "Big visions are tempting. Here’s how you separate the real progress from the pretty headlines.",
    read: "3 min read",
    art: 2,
    sections: [
      {
        title: "Spotted: a headline without a receipt.",
        text: "We’ve all been there. A big vision walks in, turns every head, and suddenly everyone’s talking. But a headline is just a headline. A public repository, a working demonstration, and a test result each tell you something different, and only together do they tell you the whole story.",
      },
      {
        title: "Ask the questions everyone’s too polite to ask.",
        text: "Thinking about a partnership or a custom build? Ask who the work actually helps, what has been checked, and what is still uncertain. Public activity alone can’t tell you whether a product is ready for your needs. A little healthy suspicion looks good on you.",
      },
      {
        title: "Small, useful, and a little bit discreet.",
        text: "A good Field Notes dispatch tells you what changed, why it matters to you, and which claims still need evidence. Jussray’s project work stays distinct from this site’s previews. The reader-facing progress is the story; the workshop keeps its own counsel. Some things a lady never tells.",
      },
      {
        title: "Follow the trail.",
        text: "Explore the projects, catch the next Field Notes dispatch, or send a custom-build inquiry. For the wider Juss & Co world, visit jussco.company. You know you love the build. XOXO, Juss & Co.",
      },
    ],
  },
];
export function findArticle(slug: string) {
  return articles.find((a) => a.slug === slug);
}
export const notesOrigin = "https://jussco-ai-fieldnotes.lovable.app";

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
