const signaturePattern = /^sha256=[a-f0-9]{64}$/;
export const WEBHOOK_MAX_BYTES = 1_000_000;

export async function verifyGithubSignature(
  body: string | ArrayBuffer,
  header: string | null,
  secret: string,
) {
  if (!header || !signaturePattern.test(header) || !secret) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signature = Uint8Array.from(header.slice(7).match(/../g)!, (pair) => parseInt(pair, 16));
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body;
  return crypto.subtle.verify("HMAC", key, signature, bytes);
}

type AuthenticatedBody = { ok: true; body: string } | { ok: false; status: 400 | 401 | 413 };

export async function authenticateGithubRequest(
  request: Request,
  secret: string,
  maxBytes = WEBHOOK_MAX_BYTES,
): Promise<AuthenticatedBody> {
  const header = request.headers.get("x-hub-signature-256");
  if (!secret || !header || !signaturePattern.test(header)) return { ok: false, status: 401 };

  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  const reader = request.body?.getReader();
  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value.byteLength > maxBytes - size) {
          void reader.cancel().catch(() => undefined);
          return { ok: false, status: 413 };
        }
        bytes.set(value, size);
        size += value.byteLength;
      }
    } catch {
      void reader.cancel().catch(() => undefined);
      return { ok: false, status: 400 };
    } finally {
      reader.releaseLock();
    }
  }

  const raw = bytes.slice(0, size).buffer;
  if (!(await verifyGithubSignature(raw, header, secret))) return { ok: false, status: 401 };
  try {
    return { ok: true, body: new TextDecoder("utf-8", { fatal: true }).decode(raw) };
  } catch {
    return { ok: false, status: 400 };
  }
}
