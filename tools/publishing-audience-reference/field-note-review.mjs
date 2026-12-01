// Server-side review preparation only. No approval creation, storage or provider mutation.
import { prepareFieldNote } from "./field-note.mjs";
import { draftDigest } from "./draft-execution.mjs";
import { draftRequest } from "./drafts.mjs";
import { verifyGitHubPublicSource } from "./field-note-sync.mjs";
const exact = (obj, keys) =>
  !!obj &&
  typeof obj === "object" &&
  !Array.isArray(obj) &&
  Object.keys(obj).length === keys.length &&
  keys.every((k) => Object.hasOwn(obj, k));
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export async function prepareFieldNoteReview({
  note,
  allowedRepos,
  config,
  now = Date.now(),
  http = fetch,
} = {}) {
  // The operator supplies the same trusted topic/segment/template/from scope as the sync runtime.
  if (
    !exact(note, ["title", "text", "source"]) ||
    !exact(note.source, ["repo", "sha", "observedAt"]) ||
    !exact(config, ["segmentId", "topicId", "templateId", "from"]) ||
    ![config.segmentId, config.topicId, config.templateId].every(
      (v) => typeof v === "string" && uuid.test(v),
    )
  )
    return { state: "blocked" };
  let edition, preview, digest;
  try {
    ({ edition } = prepareFieldNote(note, { allowedRepos, now }));
    preview = draftRequest("resend", edition, config);
    digest = await draftDigest("resend", edition, config);
  } catch {
    return { state: "blocked" };
  }
  if (!(await verifyGitHubPublicSource(note.source, { allowedRepos, http })))
    return { state: "source_unverified" };
  return {
    state: "review_required",
    decision: { action: "editorial-draft-create", provider: "resend", digest },
    preview,
  };
}
