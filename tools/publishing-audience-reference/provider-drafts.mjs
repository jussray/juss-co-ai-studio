import { executeApprovedDraft } from "./draft-execution.mjs";

const campaignId = /^[A-Za-z0-9_-]{1,128}$/;
const postId = /^post_[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const review = (id) => ({ state: "needs_review", id });
const credential = (key) => typeof key === "string" && key.trim().length > 0;
function transport(http, apiKey) {
  return async (url, method, body) => {
    const response = await http(url, {
      method,
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok || response.status === 202) throw Error("provider_readback_unverified");
    return response.json();
  };
}

function mailchimpMatches(c, id, body) {
  return (
    c.id === id &&
    c.status === "save" &&
    c.emails_sent === 0 &&
    c.recipients?.list_id === body.recipients.list_id &&
    c.recipients?.segment_opts?.saved_segment_id ===
      body.recipients.segment_opts.saved_segment_id &&
    c.settings?.subject_line === body.settings.subject_line &&
    c.settings?.from_name === body.settings.from_name &&
    c.settings?.reply_to === body.settings.reply_to &&
    c.tracking?.opens === false &&
    c.tracking?.html_clicks === false &&
    c.tracking?.text_clicks === false
  );
}

// Draft-only operations. No send or scheduling URL is constructed.
export async function executeMailchimpDraft({
  approvalId,
  edition,
  config,
  store,
  apiKey,
  http = fetch,
  now = Date.now(),
}) {
  if (!credential(apiKey) || !edition?.html?.includes("*|UNSUB|*")) return { state: "blocked" };
  const call = transport(http, apiKey);
  return executeApprovedDraft({
    approvalId,
    provider: "mailchimp",
    edition,
    config,
    store,
    now,
    async create(request, rememberProviderId) {
      const { url, body, content } = request;
      if (!/^https:\/\/us[1-9][0-9]?\.api\.mailchimp\.com\/3\.0\/campaigns$/.test(url))
        throw Error("unsafe_endpoint");
      const created = await call(url, "POST", body);
      if (typeof created.id !== "string" || !campaignId.test(created.id))
        throw Error("invalid_provider_receipt");
      const id = created.id;
      await rememberProviderId(id);
      const item = url + "/" + id;
      try {
        if (!mailchimpMatches(await call(item, "GET"), id, body)) return review(id);
        await call(item + "/content", "PUT", content);
        if (!mailchimpMatches(await call(item, "GET"), id, body)) return review(id);
        if ((await call(item + "/content", "GET")).html !== content.html) return review(id);
        return { state: "draft", id };
      } catch {
        return review(id);
      }
    },
  });
}

export async function executeBeehiivDraft({
  approvalId,
  edition,
  config,
  store,
  apiKey,
  http = fetch,
  now = Date.now(),
}) {
  if (!credential(apiKey)) return { state: "blocked" };
  const call = transport(http, apiKey);
  return executeApprovedDraft({
    approvalId,
    provider: "beehiiv",
    edition,
    config,
    store,
    now,
    async create(request, rememberProviderId) {
      const { url, body } = request;
      if (body.status !== "draft" || Object.hasOwn(body, "scheduled_at"))
        throw Error("unsafe_draft_request");
      const created = await call(url, "POST", body);
      const id = created.data?.id;
      if (typeof id !== "string" || !postId.test(id)) throw Error("invalid_provider_receipt");
      await rememberProviderId(id);
      try {
        // Creation is asynchronous. A pending result is reconciled by ID, never by another POST.
        const read = await call(
          url + "/" + id + "?expand[]=free_email_content&expand[]=free_web_content",
          "GET",
        );
        const p = read.data;
        if (
          p?.id !== id ||
          p.status !== "draft" ||
          p.title !== body.title ||
          p.content?.free?.email !== body.body_content ||
          p.content?.free?.web !== body.body_content
        )
          return review(id);
        return { state: "draft", id };
      } catch {
        return review(id);
      }
    },
  });
}
