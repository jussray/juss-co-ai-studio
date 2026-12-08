import { describe, expect, it } from "vitest";
import { draftApprovalDigest, matchesDraftApproval } from "@/lib/editorial-approval";

const draft = { title: "Field Notes", text: "For you.", html: "<p>For you.</p>" };

describe("exact editorial approval", () => {
  it("binds approval to the delivery, destination and actual content", async () => {
    const digest = await draftApprovalDigest("delivery-a", draft);
    expect(await matchesDraftApproval("delivery-a", draft, digest)).toBe(true);
    expect(await matchesDraftApproval("delivery-b", draft, digest)).toBe(false);
    expect(await matchesDraftApproval("delivery-a", { ...draft, title: "Changed" }, digest)).toBe(
      false,
    );
    expect(
      await matchesDraftApproval("delivery-a", { ...draft, html: "<p>Changed</p>" }, digest),
    ).toBe(false);
  });

  it("rejects absent or malformed approval", async () => {
    expect(await matchesDraftApproval("delivery-a", draft, undefined)).toBe(false);
    expect(await matchesDraftApproval("delivery-a", draft, "0".repeat(64))).toBe(false);
  });
});
