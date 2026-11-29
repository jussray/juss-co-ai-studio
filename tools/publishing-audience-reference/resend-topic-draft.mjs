import { executeApprovedDraft } from "./draft-execution.mjs";

const root = "https://api.resend.com/broadcasts";
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const templateSubject = "The Edit draft template";
const templateHtml = "<p>The Edit draft template.</p>";

// The source is a dedicated, inert, founder-configured draft. Never send or schedule.
export async function executeTopicBoundResendDraft({
  approvalId,
  edition,
  config,
  store,
  apiKey,
  http = fetch,
  now = Date.now(),
}) {
  if (
    typeof apiKey !== "string" ||
    !apiKey.trim() ||
    !uuid.test(config?.topicId ?? "") ||
    !uuid.test(config?.templateId ?? "")
  )
    return { state: "blocked" };
  return executeApprovedDraft({
    approvalId,
    provider: "resend",
    edition,
    config,
    store,
    now,
    async create(request) {
      const { topicId, templateId } = request.topicBinding;
      const body = request.body;
      const call = async (id, method = "GET", payload, duplicate = false) => {
        const response = await http(root + "/" + id + (duplicate ? "/duplicate" : ""), {
          method,
          redirect: "error",
          signal: AbortSignal.timeout(10000),
          headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
          ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
        });
        if (!response.ok || response.status === 202) throw Error("unverified_provider_result");
        return response.json();
      };
      const scoped = (r, id) =>
        r?.object === "broadcast" &&
        r.id === id &&
        r.topic_id === topicId &&
        r.segment_id === body.segment_id &&
        r.from === body.from &&
        r.status === "draft" &&
        r.sent_at === null &&
        r.scheduled_at === null &&
        r.reply_to === null &&
        r.preview_text === null;
      const inert = (r, id) =>
        scoped(r, id) && r.subject === templateSubject && r.html === templateHtml;
      const source = await call(templateId);
      if (!inert(source, templateId)) throw Error("template_scope_mismatch");
      const copy = await call(templateId, "POST", undefined, true);
      if (!uuid.test(copy?.id ?? "") || copy.id === templateId) throw Error("invalid_copy");
      const id = copy.id;
      try {
        if (!inert(await call(id), id)) return { state: "needs_review", id };
        await call(id, "PATCH", { subject: body.subject, html: body.html });
        const final = await call(id);
        if (!scoped(final, id) || final.subject !== body.subject || final.html !== body.html)
          return { state: "needs_review", id };
        return { state: "draft", id };
      } catch {
        return { state: "needs_review", id };
      }
    },
  });
}
