export const collaborationOptions = [
  {
    id: "research",
    label: "Research and education",
    scope: "Describe a public research question, expected learning, and a small experiment.",
  },
  {
    id: "integration",
    label: "Technology integration",
    scope: "Identify a public capability, a compatible interface, and a bounded validation plan.",
  },
  {
    id: "creative",
    label: "Creative collaboration",
    scope: "Identify a public project, an intended audience, and an example deliverable.",
  },
  {
    id: "feedback",
    label: "Product feedback",
    scope: "Identify a public product, a usability observation, and a proposed improvement.",
  },
] as const;

export function prepareCollaboration(value: unknown) {
  const option = collaborationOptions.find((item) => item.id === value);
  if (!option) throw new Error("Choose a supported collaboration type.");
  return {
    status: "draft" as const,
    submitted: false as const,
    summary: `Collaboration: ${option.label}\nPrepare: ${option.scope}\nReview: use public project information only. Do not include credentials or personal information.\nNot submitted. No intake service is connected.`,
  };
}
