// Server-side boundary. Dependencies must be authenticated service bindings,
// not caller-provided readiness flags or arbitrary network URLs.
const VERSION = "jussco-editorial-v1";
const SOURCES = new Set(["the-edit", "company-home", "ai-studio"]);
const json = (status, value) =>
  Response.json(value, {
    status,
    headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
const hex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
export const captureReady = (d) =>
  d.ready === true &&
  ["verifyBot", "createPending", "sendConfirmation", "confirm", "unsubscribe"].every(
    (k) => typeof d[k] === "function",
  );
async function boundedJson(req) {
  if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json" || !req.body)
    throw Error("invalid_body");
  const reader = req.body.getReader();
  let size = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        throw Error("body_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    bytes.set(c, off);
    off += c.length;
  }
  const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("invalid_body");
  return value;
}
export async function handleAudience(req, d, cfg) {
  const url = new URL(req.url);
  if (url.origin !== cfg.origin) return json(404, { error: "not_found" });
  const path = url.pathname;
  if (path === "/api/audience/status" && req.method === "GET") {
    const status = captureReady(d) ? "ready" : "disabled";
    return json(200, {
      service: "jussco-audience",
      capture: status,
      confirmation: status,
      ...(status === "ready" && d.turnstileSiteKey ? { turnstileSiteKey: d.turnstileSiteKey } : {}),
    });
  }
  if (
    !["/api/audience/subscribe", "/api/audience/confirm", "/api/audience/unsubscribe"].includes(
      path,
    )
  )
    return json(404, { error: "not_found" });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (req.headers.get("origin") !== cfg.origin) return json(403, { error: "origin_rejected" });
  if (path === "/api/audience/subscribe" && !captureReady(d))
    return json(503, { error: "unavailable" });
  let body;
  try {
    body = await boundedJson(req);
  } catch {
    return json(400, { error: "invalid_body" });
  }
  try {
    if (path !== "/api/audience/subscribe") {
      if (typeof body.token !== "string" || body.token.length < 1 || body.token.length > 256)
        return json(400, { error: "invalid_token" });
      const ok = path.endsWith("/unsubscribe")
        ? await d.unsubscribe(body.token)
        : await d.confirm(body.token);
      return ok
        ? json(200, { status: path.endsWith("/unsubscribe") ? "unsubscribed" : "confirmed" })
        : json(400, { error: "invalid_token" });
    }
    if (
      body.consent !== true ||
      typeof body.email !== "string" ||
      typeof body.botToken !== "string" ||
      !body.botToken ||
      body.botToken.length > 2048
    )
      return json(400, { error: "invalid_request" });
    const email = body.email.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return json(400, { error: "invalid_request" });
    if (!(await d.verifyBot(body.botToken))) return json(403, { error: "verification_failed" });
    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash = hex(
      new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))),
    );
    const unsubscribeToken = hex(crypto.getRandomValues(new Uint8Array(32)));
    const unsubscribeHash = hex(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(unsubscribeToken)),
      ),
    );
    const now = Date.now();
    const created = await d.createPending({
      email,
      tokenHash,
      unsubscribeHash,
      consentVersion: VERSION,
      source: SOURCES.has(body.source) ? body.source : "the-edit",
      createdAt: now,
      expiresAt: now + 24 * 60 * 60 * 1000,
    });
    if (created) {
      const receipt = await d.sendConfirmation({ email, token, unsubscribeToken });
      if (receipt?.accepted !== true) return json(503, { error: "unavailable" });
    }
    return json(202, { status: "confirmation_pending" });
  } catch {
    return json(503, { error: "unavailable" });
  }
}
