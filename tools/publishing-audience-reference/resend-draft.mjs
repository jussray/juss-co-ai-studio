import { draftRequest } from "./drafts.mjs";
import { executeApprovedDraft } from "./draft-execution.mjs";

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const endpoint = "https://api.resend.com/broadcasts";

// Server-only adapter. Credentials and the store are supplied by the trusted runtime.
// This path cannot send, schedule, export contacts, or create its own approval.
export async function executeResendDraft({
  approvalId,
  edition,
  config,
  store,
  apiKey,
  http = fetch,
  now = Date.now(),
}) {
  if (typeof apiKey !== "string" || !apiKey.trim()) return { state: "blocked" };
  if (config?.topicId !== undefined || config?.templateId !== undefined)
    return { state: "blocked" };
  return executeApprovedDraft({
    approvalId,
    provider: "resend",
    edition,
    config,
    store,
    now,
    async create(request) {
      const expected = draftRequest("resend", edition, config);
      if (
        request.url !== endpoint ||
        JSON.stringify(request) !== JSON.stringify(expected) ||
        request.body.send !== false ||
        Object.hasOwn(request.body, "scheduled_at")
      ) {
        throw Error("unsafe_draft_request");
      }
      const headers = {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
      };
      const create = await http(endpoint, {
        method: "POST",
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify(request.body),
      });
      if (!create.ok) throw Error("provider_outcome_unknown");
      const receipt = await create.json();
      if (typeof receipt.id !== "string" || !uuid.test(receipt.id)) {
        throw Error("invalid_provider_receipt");
      }
      const read = await http(endpoint + "/" + receipt.id, {
        method: "GET",
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      if (!read.ok) throw Error("provider_readback_unavailable");
      const result = await read.json();
      if (
        result.id !== receipt.id ||
        result.object !== "broadcast" ||
        result.status !== "draft" ||
        result.sent_at !== null ||
        result.scheduled_at !== null ||
        result.segment_id !== request.body.segment_id ||
        result.from !== request.body.from ||
        result.subject !== request.body.subject ||
        result.html !== request.body.html
      ) {
        throw Error("provider_readback_mismatch");
      }
      return { state: "draft", id: receipt.id };
    },
  });
}
