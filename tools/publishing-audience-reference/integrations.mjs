// Server-only reference adapters. No live configuration is supplied here.
const hex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (value) =>
  hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
export async function verifySignupBot(token, config, http = fetch) {
  if (
    typeof token !== "string" ||
    !token ||
    token.length > 2048 ||
    typeof config?.secret !== "string" ||
    !config.secret ||
    config.hostname !== "www.jussco.company"
  )
    return false;
  try {
    const r = await http("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({ secret: config.secret, response: token }),
    });
    if (!r.ok) return false;
    const data = await r.json();
    return (
      data.success === true &&
      data.hostname === config.hostname &&
      data.action === "editorial_signup"
    );
  } catch {
    return false;
  }
}
export async function sendResendConfirmation(message, config, http = fetch) {
  if (
    typeof config?.apiKey !== "string" ||
    !config.apiKey ||
    !/^[-a-z0-9.]+@jussco\.company$/i.test(config.from) ||
    typeof message?.email !== "string" ||
    message.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message.email) ||
    !/^[a-f0-9]{64}$/.test(message.token) ||
    !/^[a-f0-9]{64}$/.test(message.unsubscribeToken) ||
    message.unsubscribeToken === message.token
  )
    throw Error("invalid_confirmation_config");
  const url = "https://www.jussco.company/confirm-editorial.html#token=" + message.token;
  const unsubscribeUrl =
    "https://www.jussco.company/unsubscribe-editorial.html#token=" + message.unsubscribeToken;
  const key = "confirmation/" + (await sha256(message.token));
  try {
    const r = await http("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + config.apiKey,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({
        from: config.from,
        to: [message.email],
        subject: "Confirm your Juss & Co. editorial subscription",
        text:
          "Confirm your request to receive The Edit: " +
          url +
          "\nIf you did not request this, ignore this message or cancel the request: " +
          unsubscribeUrl,
      }),
    });
    if (!r.ok) throw Error("provider_rejected");
    const data = await r.json();
    if (typeof data.id !== "string" || !data.id || data.id.length > 256)
      throw Error("invalid_receipt");
    return { accepted: true, providerMessageId: data.id };
  } catch {
    throw Error("confirmation_outcome_unknown");
  }
}
