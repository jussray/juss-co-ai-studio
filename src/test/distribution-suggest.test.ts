import { describe, expect, it } from "vitest";
import { suggestDistribution } from "@/lib/distribution-suggest";

describe("distribution suggestions", () => {
  it("separates recommendation, configuration and publication authority", () => {
    const result = suggestDistribution({ passed: 2, withheld: 1 }, "configured_unverified");
    expect(result.metrics).toBe("unknown");
    expect(result.authorizesPublication).toBe(false);
    expect(result.delivery).toBe("blocked_pending_provider_receipt_store");
    expect(result.next.some((item) => item.includes("Mailchimp"))).toBe(true);
  });
});
