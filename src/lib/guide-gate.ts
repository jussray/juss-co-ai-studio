// A deployment interlock, not a rate limiter or a monetary budget.
// Enable only after provider-side limits and owner authorization are verified.
export async function withGuideApproval<T>(enabled: unknown, work: () => Promise<T>) {
  if (enabled !== "true") {
    return { text: null, error: "The AI guide is paused. Local examples remain available." };
  }
  return work();
}
