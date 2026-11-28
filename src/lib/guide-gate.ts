// A deployment interlock, not a rate limiter or a monetary budget.
// Enable only after provider-side limits and owner authorization are verified.
export function guideStatus(enabled: unknown) {
  return { enabled: enabled === "true" };
}

export async function withGuideApproval<T>(enabled: unknown, work: () => Promise<T>) {
  if (!guideStatus(enabled).enabled) {
    return { text: null, error: "The AI guide is paused. Local examples remain available." };
  }
  return work();
}
