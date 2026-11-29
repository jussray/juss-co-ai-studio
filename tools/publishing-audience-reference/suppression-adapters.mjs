// Server-owned adapters. Only existing, mapped editorial subscriptions are mutable.
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const listId = /^[A-Za-z0-9_-]{1,100}$/;
const memberId = /^[a-f0-9]{32}$/;
const matches = (actual, expected) =>
  typeof actual === "string" && actual.trim().toLowerCase() === expected.trim().toLowerCase();

export function createSuppressionAdapter({ provider, scopeId, apiKey, server, http = fetch }) {
  if (typeof apiKey !== "string" || !apiKey.trim() || typeof scopeId !== "string")
    throw Error("suppression_config_invalid");
  const call = async (url, method = "GET", body) => {
    const response = await http(url, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok || response.status === 202) throw Error("suppression_unverified");
    return response.status === 204 ? null : response.json();
  };
  if (provider === "mailchimp") {
    if (!/^us[1-9][0-9]?$/.test(server ?? "") || !listId.test(scopeId))
      throw Error("suppression_config_invalid");
  } else if (provider === "beehiiv") {
    if (!scopeId.startsWith("pub_") || !uuid.test(scopeId.slice(4)))
      throw Error("suppression_config_invalid");
  } else if (provider === "resend") {
    if (!uuid.test(scopeId)) throw Error("suppression_config_invalid");
  } else {
    throw Error("suppression_config_invalid");
  }
  return {
    async suppressExisting(target) {
      const { contactId, email } = target;
      if (target.scopeId !== scopeId || typeof email !== "string" || !email)
        throw Error("suppression_scope_mismatch");
      const receipt = { state: "suppressed", scopeId, contactId };
      if (provider === "mailchimp") {
        if (typeof contactId !== "string" || !memberId.test(contactId))
          throw Error("invalid_contact");
        const url =
          "https://" + server + ".api.mailchimp.com/3.0/lists/" + scopeId + "/members/" + contactId;
        const check = (r) =>
          r?.id === contactId && r.list_id === scopeId && matches(r.email_address, email);
        const before = await call(url);
        if (!check(before)) throw Error("contact_mismatch");
        if (before.status !== "unsubscribed") {
          await call(url, "PATCH", { status: "unsubscribed" });
        }
        const after = await call(url);
        if (!check(after) || after.status !== "unsubscribed") throw Error("suppression_unverified");
        return receipt;
      }
      if (provider === "beehiiv") {
        if (
          typeof contactId !== "string" ||
          !contactId.startsWith("sub_") ||
          !uuid.test(contactId.slice(4))
        )
          throw Error("invalid_contact");
        const url =
          "https://api.beehiiv.com/v2/publications/" + scopeId + "/subscriptions/" + contactId;
        const check = (r) => r?.data?.id === contactId && matches(r.data.email, email);
        const before = await call(url);
        if (!check(before)) throw Error("contact_mismatch");
        if (before.data.status !== "inactive") await call(url, "PUT", { unsubscribe: true });
        const after = await call(url);
        if (!check(after) || after.data.status !== "inactive")
          throw Error("suppression_unverified");
        return receipt;
      }
      // Resend scope means the dedicated editorial topic, not a global contact opt-out.
      if (typeof contactId !== "string" || !uuid.test(contactId)) throw Error("invalid_contact");
      const url = "https://api.resend.com/contacts/" + contactId;
      const check = (r) => r?.id === contactId && matches(r.email, email);
      if (!check(await call(url))) throw Error("contact_mismatch");
      const topic = async () => {
        const result = await call(url + "/topics");
        if (!Array.isArray(result?.data) || result.has_more !== false)
          throw Error("topic_readback_incomplete");
        const matching = result.data.filter((entry) => entry.id === scopeId);
        if (matching.length !== 1) throw Error("topic_scope_unverified");
        return matching[0].subscription;
      };
      const before = await topic();
      if (before !== "opt_out") {
        if (before !== "opt_in") throw Error("topic_scope_unverified");
        await call(url + "/topics", "PATCH", [{ id: scopeId, subscription: "opt_out" }]);
      }
      if (!check(await call(url)) || (await topic()) !== "opt_out")
        throw Error("suppression_unverified");
      return receipt;
    },
  };
}
