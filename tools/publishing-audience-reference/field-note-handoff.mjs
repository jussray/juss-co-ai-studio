import { prepareFieldNote } from "./field-note.mjs";
import { executeApprovedDraft } from "./draft-execution.mjs";

// Internal, server-only composition. NOT an HTTP route or an authorization service.
// Caller must independently verify public source and caller authority, and own
// the allowlist, clock, provider config, approval store and draft-only transport.
export async function executeFieldNote({
  note,
  allowedRepos,
  now,
  approvalId,
  provider,
  config,
  store,
  create,
} = {}) {
  if (!Number.isSafeInteger(now) || now < 0) return { state: "blocked" };
  let edition;
  try {
    ({ edition } = prepareFieldNote(note, { allowedRepos, now }));
  } catch {
    return { state: "blocked" };
  }
  return executeApprovedDraft({ approvalId, provider, edition, config, store, now, create });
}
