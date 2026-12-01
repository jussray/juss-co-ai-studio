// Production candidate: mount only the exact Field Note sync path at the verified host.
// No FCR signing key, Lab admin token, subscriber access or send API is needed.
import { createFieldNoteSignedSync, verifyGitHubPublicSource } from "./field-note-sync.mjs";
import { prepareFieldNote } from "./field-note.mjs";
import { executeTopicBoundResendDraft } from "./resend-topic-draft.mjs";
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const host = "notes.jussco.company",
  path = "/api/field-note/sync";
const reply = (state, status) =>
  Response.json(
    { state },
    { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
  );
export async function createFieldNoteResendRuntime(env, { http = fetch, clock = Date.now } = {}) {
  const allowedRepos =
    typeof env?.FIELD_NOTE_ALLOWED_REPOS === "string"
      ? env.FIELD_NOTE_ALLOWED_REPOS.split(",").map((s) => s.trim())
      : [];
  const config = {
    topicId: env?.EDITORIAL_RESEND_TOPIC_ID,
    templateId: env?.EDITORIAL_RESEND_TEMPLATE_ID,
    segmentId: env?.EDITORIAL_RESEND_SEGMENT_ID,
    from: env?.EDITORIAL_RESEND_FROM,
  };
  let handler;
  if (
    env?.FIELD_NOTE_SYNC_ENABLED === "true" &&
    typeof env.FIELD_NOTE_SYNC_TOKEN === "string" &&
    /^[a-f0-9]{64}$/.test(env.FIELD_NOTE_SYNC_TOKEN) &&
    allowedRepos.length > 0 &&
    allowedRepos.length <= 50 &&
    allowedRepos.every((r) => /^[A-Za-z0-9_-]{1,100}$/.test(r)) &&
    [config.topicId, config.templateId, config.segmentId].every(
      (v) => typeof v === "string" && uuid.test(v),
    ) &&
    typeof config.from === "string" &&
    /^[a-z0-9._-]+@jussco\.company$/i.test(config.from) &&
    typeof env.RESEND_API_KEY === "string" &&
    env.RESEND_API_KEY.trim() &&
    typeof env.FCR_EDITORIAL_PUBLIC_KEY === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(env.FCR_EDITORIAL_PUBLIC_KEY) &&
    typeof env.DB?.prepare === "function"
  ) {
    try {
      const keyBytes = Uint8Array.from(
        atob(env.FCR_EDITORIAL_PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/")),
        (c) => c.charCodeAt(0),
      );
      const grantKey = await crypto.subtle.importKey("raw", keyBytes, { name: "Ed25519" }, false, [
        "verify",
      ]);
      handler = createFieldNoteSignedSync({
        db: env.DB,
        grantKey,
        syncToken: env.FIELD_NOTE_SYNC_TOKEN,
        allowedRepos,
        provider: "resend",
        config,
        clock,
        verifyPublicSource: (source) => verifyGitHubPublicSource(source, { allowedRepos, http }),
        executeDraft: async ({ note, approvalId, store, now }) => {
          let edition;
          try {
            ({ edition } = prepareFieldNote(note, { allowedRepos, now }));
          } catch {
            return { state: "blocked" };
          }
          return executeTopicBoundResendDraft({
            approvalId,
            edition,
            config,
            store,
            now,
            apiKey: env.RESEND_API_KEY,
            http,
          });
        },
      });
    } catch {
      /* do not reveal configuration or key material */
    }
  }
  return async (req) => {
    const url = new URL(req.url);
    if (url.protocol !== "https:" || url.host !== host || url.pathname !== path || url.search)
      return reply("not_found", 404);
    return handler ? handler(req) : reply("unavailable", 503);
  };
}
