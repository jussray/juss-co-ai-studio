// Draft preparation only. No network calls, credentials, subscriber export or send actions.
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const sender = (v) => typeof v === "string" && /^[a-z0-9._-]+@jussco\.company$/i.test(v);
const id = (v) => typeof v === "string" && /^[a-z0-9_-]{1,100}$/i.test(v);
const brand = "Juss & Co. — The Edit";
const invalid = () => {
  throw Error("invalid_draft_scope");
};

export function draftRequest(provider, edition, config) {
  if (
    !edition ||
    typeof edition.title !== "string" ||
    !edition.title.trim() ||
    edition.title.length > 150 ||
    typeof edition.html !== "string" ||
    !edition.html.trim() ||
    edition.html.length > 250000 ||
    !config
  ) {
    invalid();
  }
  if (provider === "mailchimp") {
    if (
      !/^us[1-9][0-9]?$/.test(config.server ?? "") ||
      !id(config.listId) ||
      !Number.isSafeInteger(config.segmentId) ||
      config.segmentId < 1 ||
      !sender(config.from)
    ) {
      invalid();
    }
    return {
      url: `https://${config.server}.api.mailchimp.com/3.0/campaigns`,
      body: {
        type: "regular",
        recipients: {
          list_id: config.listId,
          segment_opts: { saved_segment_id: config.segmentId },
        },
        settings: { subject_line: edition.title, from_name: brand, reply_to: config.from },
        tracking: { opens: false, html_clicks: false, text_clicks: false },
      },
      content: { html: edition.html },
    };
  }
  if (provider === "resend") {
    if (!uuid.test(config.segmentId ?? "") || !sender(config.from)) invalid();
    const scoped = config.topicId !== undefined || config.templateId !== undefined;
    if (scoped && (!uuid.test(config.topicId ?? "") || !uuid.test(config.templateId ?? "")))
      invalid();
    return {
      url: "https://api.resend.com/broadcasts",
      ...(scoped
        ? { topicBinding: { topicId: config.topicId, templateId: config.templateId } }
        : {}),
      body: {
        segment_id: config.segmentId,
        from: `${brand} <${config.from}>`,
        subject: edition.title,
        html: edition.html + '<p><a href="{{{RESEND_UNSUBSCRIBE_URL}}}">Unsubscribe</a></p>',
        send: false,
      },
    };
  }
  if (provider === "beehiiv") {
    if (
      typeof config.publicationId !== "string" ||
      !config.publicationId.startsWith("pub_") ||
      !uuid.test(config.publicationId.slice(4))
    ) {
      invalid();
    }
    return {
      url: `https://api.beehiiv.com/v2/publications/${config.publicationId}/posts`,
      body: {
        title: edition.title,
        body_content: edition.html,
        status: "draft",
        email_capture_type_override: "none",
        custom_link_tracking_enabled: false,
      },
    };
  }
  return invalid();
}
