import { describe, expect, it, vi } from "vitest";
import { guideStatus, withGuideApproval } from "@/lib/guide-gate";

describe("AI guide deployment interlock", () => {
  it("exposes only the same effective boolean used by the server gate", async () => {
    const work = vi.fn(async () => ({ text: "reply", error: null }));
    for (const value of [undefined, null, false, true, "", "TRUE", " true ", "false", "1"]) {
      expect(guideStatus(value)).toEqual({ enabled: false });
      expect((await withGuideApproval(value, work)).text).toBeNull();
    }
    expect(work).not.toHaveBeenCalled();
    expect(guideStatus("true")).toEqual({ enabled: true });
    expect(await withGuideApproval("true", work)).toEqual({ text: "reply", error: null });
    expect(work).toHaveBeenCalledTimes(1);
  });
  it("does not invoke the gateway when configuration is missing", async () => {
    const work = vi.fn(async () => ({ text: "reply", error: null }));
    expect(await withGuideApproval(undefined, work)).toEqual({
      text: null,
      error: "The AI guide is paused. Local examples remain available.",
    });
    expect(work).not.toHaveBeenCalled();
  });
  it("rejects ambiguous and false settings", async () => {
    const work = vi.fn(async () => ({ text: "reply", error: null }));
    for (const value of ["false", "TRUE", " true ", "1", "", null, true]) {
      expect((await withGuideApproval(value, work)).text).toBeNull();
    }
    expect(work).not.toHaveBeenCalled();
  });
  it("allows the callback only with the exact enabled setting", async () => {
    const work = vi.fn(async () => ({ text: "reply", error: null }));
    expect(await withGuideApproval("true", work)).toEqual({ text: "reply", error: null });
    expect(work).toHaveBeenCalledTimes(1);
  });
});
