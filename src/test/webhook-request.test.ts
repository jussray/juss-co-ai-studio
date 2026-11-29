import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { authenticateGithubRequest } from "@/lib/webhook-request";

const secret = "synthetic-test-key";
function sign(body: string | ArrayBuffer) {
  const bytes = typeof body === "string" ? body : new Uint8Array(body);
  return "sha256=" + createHmac("sha256", secret).update(bytes).digest("hex");
}

function request(body: string | ArrayBuffer, signature = sign(body)) {
  return new Request("https://example.invalid/webhook", {
    method: "POST",
    headers: { "x-hub-signature-256": signature },
    body,
  });
}

describe("GitHub webhook request boundary", () => {
  it("accepts the exact byte limit", async () => {
    expect(await authenticateGithubRequest(request("é"), secret, 2)).toEqual({
      ok: true,
      body: "é",
    });
  });

  it("rejects multibyte payloads over the byte limit", async () => {
    expect(await authenticateGithubRequest(request("éé"), secret, 3)).toEqual({
      ok: false,
      status: 413,
    });
  });

  it("verifies the original bytes before decoding the body", async () => {
    const bytes = Uint8Array.of(239, 187, 191, 123, 125).buffer;
    expect(await authenticateGithubRequest(request(bytes), secret)).toEqual({
      ok: true,
      body: "{}",
    });
  });

  it("rejects mismatched signatures", async () => {
    expect(await authenticateGithubRequest(request("{}", sign("[]")), secret)).toEqual({
      ok: false,
      status: 401,
    });
  });

  it("rejects authenticated invalid UTF-8", async () => {
    const bytes = Uint8Array.of(255).buffer;
    expect(await authenticateGithubRequest(request(bytes), secret)).toEqual({
      ok: false,
      status: 400,
    });
  });

  it("cancels the oversized stream before consuming the remaining chunks", async () => {
    let pulls = 0;
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls++;
        controller.enqueue(Uint8Array.of(65, 65));
        if (pulls === 8) controller.close();
      },
      cancel() {
        cancelled = true;
      },
    });
    const input: RequestInit & { duplex: "half" } = {
      method: "POST",
      headers: { "x-hub-signature-256": sign("A".repeat(16)) },
      body,
      duplex: "half",
    };
    const result = await authenticateGithubRequest(
      new Request("https://example.invalid/webhook", input),
      secret,
      3,
    );
    expect(result).toEqual({ ok: false, status: 413 });
    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThan(8);
  });

  it("rejects missing configuration without reading the body", async () => {
    const input = request("{}");
    expect(await authenticateGithubRequest(input, "")).toEqual({ ok: false, status: 401 });
    expect(input.bodyUsed).toBe(false);
  });
});
