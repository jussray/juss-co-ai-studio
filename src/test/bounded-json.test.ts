import { describe, expect, it } from "vitest";
import { readBoundedJson } from "@/lib/bounded-json";

describe("Bounded JSON", () => {
  const encoder = new TextEncoder();

  it("accepts valid JSON at the exact byte limit", async () => {
    const text = JSON.stringify({ name: "雪" });
    expect(await readBoundedJson(new Response(text), encoder.encode(text).length)).toEqual({
      name: "雪",
    });
  });

  it("cancels an oversized response before consuming the remainder", async () => {
    let cancelled = false;
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls++;
        controller.enqueue(encoder.encode(pulls === 1 ? '["' : pulls === 5 ? '"]' : "aaaa"));
        if (pulls === 5) controller.close();
      },
      cancel() {
        cancelled = true;
      },
    });
    await expect(readBoundedJson(new Response(stream), 5)).rejects.toThrow("Oversized response");
    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThan(5);
  });

  it("rejects invalid UTF-8", async () => {
    await expect(readBoundedJson(new Response(Uint8Array.of(34, 255, 34)), 100)).rejects.toThrow();
  });

  it("rejects non-success responses even when their JSON is valid", async () => {
    await expect(readBoundedJson(new Response("{}", { status: 403 }), 100)).rejects.toThrow();
  });

  it("rejects invalid JSON", async () => {
    await expect(readBoundedJson(new Response("{"), 100)).rejects.toThrow();
  });
});
