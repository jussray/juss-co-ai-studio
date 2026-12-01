import { prepareFieldNote } from "./field-note.mjs";
import { executeFieldNote } from "./field-note-handoff.mjs";
import { createDraftStore, draftDigest } from "./draft-execution.mjs";
import { importEditorialGrant } from "./grant.mjs";

const route = "/api/field-note/sync";
const tokenPattern = /^[a-f0-9]{64}$/;
const repoPattern = /^[A-Za-z0-9_-]{1,100}$/;
const shaPattern = /^[a-f0-9]{40}$/;
const maxBytes = 65536;
const json = (state, status) =>
  Response.json(
    { state },
    { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
  );
const exactKeys = (obj, keys) =>
  !!obj &&
  typeof obj === "object" &&
  !Array.isArray(obj) &&
  Object.keys(obj).length === keys.length &&
  keys.every((k) => Object.hasOwn(obj, k));
const validToken = (x) => typeof x === "string" && tokenPattern.test(x);
async function equal(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all(
    [a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))),
  );
  const aa = new Uint8Array(x),
    bb = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}
async function readBoundedJson(req) {
  const n = req.headers.get("content-length");
  if (n !== null && Number(n) > maxBytes)
    throw Object.assign(Error("body too large"), { tooLarge: true });
  if (!req.body) throw Error("missing body");
  const reader = req.body.getReader();
  const parts = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        throw Object.assign(Error("body too large"), { tooLarge: true });
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

// Public-only, fixed origin and allowlisted path. No GitHub credential or private access.
// Verifies repository visibility and exact SHA, not the accuracy of note text.
export async function verifyGitHubPublicSource(source, { allowedRepos, http = fetch } = {}) {
  if (
    !source ||
    typeof source.repo !== "string" ||
    !repoPattern.test(source.repo) ||
    !Array.isArray(allowedRepos) ||
    !allowedRepos.includes(source.repo) ||
    typeof source.sha !== "string" ||
    !shaPattern.test(source.sha)
  )
    return false;
  const repo = `jussray/${source.repo}`,
    url = `https://api.github.com/repos/${repo}`;
  const opts = () => ({
    method: "GET",
    redirect: "error",
    headers: { accept: "application/vnd.github+json", "user-agent": "jussco-field-note" },
    signal: AbortSignal.timeout(8000),
  });
  try {
    const rr = await http(url, opts());
    if (!rr.ok) return false;
    const info = await rr.json();
    if (
      info.full_name?.toLowerCase() !== repo.toLowerCase() ||
      info.private !== false ||
      info.visibility !== "public"
    )
      return false;
    const cr = await http(`${url}/commits/${source.sha}`, opts());
    if (!cr.ok) return false;
    return (await cr.json()).sha === source.sha;
  } catch {
    return false;
  }
}

// Mount server-side only. Dependencies (including provider and approval store) must
// be configured by the operator, never derived from browser or request input.
// FIELD_NOTE_SYNC_TOKEN is a dedicated secret, NOT LAB_ADMIN_TOKEN.
export function createFieldNoteSync({
  syncToken,
  allowedRepos,
  provider,
  config,
  store,
  clock = Date.now,
  verifyPublicSource,
  create,
  executeDraft,
  authorizeGrant,
  requireGrant = false,
} = {}) {
  return async function handle(req) {
    if (new URL(req.url).pathname !== route) return json("not_found", 404);
    if (req.method !== "POST") return json("method_not_allowed", 405);
    if (
      !validToken(syncToken) ||
      !Array.isArray(allowedRepos) ||
      !allowedRepos.length ||
      !["beehiiv", "mailchimp", "resend"].includes(provider) ||
      !config ||
      !store ||
      typeof verifyPublicSource !== "function" ||
      (typeof create !== "function" && typeof executeDraft !== "function") ||
      (requireGrant && typeof authorizeGrant !== "function")
    )
      return json("unavailable", 503);
    const supplied = req.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (!validToken(supplied) || !(await equal(supplied, syncToken)))
      return json("unauthorized", 401);
    // No CORS and no browser access; this is a server-to-server API.
    if (req.headers.has("origin")) return json("forbidden", 403);
    if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
      return json("unsupported_media_type", 415);
    let payload;
    try {
      payload = await readBoundedJson(req);
    } catch (e) {
      return json(e.tooLarge ? "body_too_large" : "invalid_request", e.tooLarge ? 413 : 400);
    }
    if (
      !exactKeys(
        payload,
        requireGrant ? ["note", "approvalId", "grant"] : ["note", "approvalId"],
      ) ||
      typeof payload.approvalId !== "string" ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(payload.approvalId) ||
      !exactKeys(payload.note, ["title", "text", "source"]) ||
      !exactKeys(payload.note.source, ["repo", "sha", "observedAt"])
    )
      return json("invalid_request", 400);
    const { note, approvalId } = payload;
    const now = clock();
    try {
      prepareFieldNote(note, { allowedRepos, now });
    } catch {
      return json("invalid_note", 422);
    }
    try {
      if ((await verifyPublicSource(note.source)) !== true) return json("source_unverified", 422);
    } catch {
      return json("source_unverified", 422);
    }
    if (requireGrant) {
      let granted;
      try {
        granted = await authorizeGrant({ note, approvalId, grant: payload.grant, now: clock() });
      } catch {
        return json("needs_review", 502);
      }
      if (granted === "needs_review") return json("needs_review", 502);
      if (granted !== "imported" && granted !== "exists") return json("grant_rejected", 403);
    }
    let result;
    try {
      const input = {
        note,
        approvalId,
        allowedRepos,
        provider,
        config,
        store,
        now: clock(),
        create,
      };
      result =
        typeof executeDraft === "function"
          ? await executeDraft(input)
          : await executeFieldNote(input);
    } catch {
      return json("needs_review", 502);
    }
    if (result.state === "draft") return json("draft", 201);
    if (result.state === "needs_review") return json("needs_review", 502);
    return json("blocked", 409);
  };
}

// Production candidate entry: the same database supplies grant import and atomic claim.
// FCR's private signing key stays with FCR; only a trusted public key belongs here.
export function createFieldNoteSignedSync({
  db,
  grantKey,
  allowedRepos,
  provider,
  config,
  ...deps
} = {}) {
  const ready =
    db &&
    typeof db.prepare === "function" &&
    grantKey?.type === "public" &&
    grantKey.algorithm?.name === "Ed25519";
  return createFieldNoteSync({
    ...deps,
    allowedRepos,
    provider,
    config,
    store: ready ? createDraftStore(db) : null,
    requireGrant: true,
    async authorizeGrant({ note, approvalId, grant, now }) {
      if (
        !exactKeys(grant, ["payload", "signature"]) ||
        typeof grant.payload !== "string" ||
        !/^[A-Za-z0-9_-]{1,4096}$/.test(grant.payload)
      )
        return "blocked";
      // Untrusted prefilter only: prevent importing grants for unrelated content.
      // The existing upstream importer performs the cryptographic verification.
      let claims;
      try {
        claims = JSON.parse(
          new TextDecoder("utf-8", { fatal: true }).decode(
            Uint8Array.from(atob(grant.payload.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
              c.charCodeAt(0),
            ),
          ),
        );
      } catch {
        return "blocked";
      }
      const { edition } = prepareFieldNote(note, { allowedRepos, now });
      if (
        claims?.id !== approvalId ||
        claims.provider !== provider ||
        claims.digest !== (await draftDigest(provider, edition, config))
      )
        return "blocked";
      return importEditorialGrant({ envelope: grant, key: grantKey, db, now });
    },
  });
}
