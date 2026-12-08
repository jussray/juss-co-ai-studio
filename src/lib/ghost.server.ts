/** Retired provider. Preserve historical records; no Ghost request is permitted. */
export async function createGhostDraft() {
  return { ok: false as const, reason: "ghost_retired" };
}
