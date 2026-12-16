export type ClearAnswer = {
  q: string;
  a: string;
  to: "/projects" | "/try" | "/build-with-us" | "/newsletter";
  link: string;
};

export const founderAnswer: ClearAnswer = {
  q: "Who built these projects?",
  a: "Jussray built the Juss & Co ecosystem. This site presents public project information and editorial introductions.",
  to: "/projects",
  link: "Explore the projects",
};
export const runtimeAnswer: ClearAnswer = {
  q: "Can I run PromptOS or Chief AI here?",
  a: "No. The local previews are generic instruction-design and decision-review examples. Optional AI answers use the separate site guide when approved.",
  to: "/try",
  link: "Explore the prompt previews",
};
export const evidenceAnswer: ClearAnswer = {
  q: "Does public GitHub activity mean a product is live?",
  a: "No. Source activity shows development work, not verified launch, deployment or availability.",
  to: "/projects",
  link: "Inspect the public source trail",
};
export const inquiryAnswer: ClearAnswer = {
  q: "How do I request a custom AI build?",
  a: "Use the build inquiry form to share your idea, who it helps and the next step you need. Sending an inquiry is not a booking or delivery commitment.",
  to: "/build-with-us",
  link: "Send a build inquiry",
};
export const paymentAnswer: ClearAnswer = {
  q: "Can I pay through JussPay on this site?",
  a: "No. This site shows public project information and read-only offer checks. It does not provide checkout or establish payment readiness.",
  to: "/projects",
  link: "Explore the project information",
};
