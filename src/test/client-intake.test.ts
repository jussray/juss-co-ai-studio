import { describe, expect, it } from "vitest";
import { intakeSchema, intakeSaveResult } from "@/lib/client-intake";

const valid = {
  id: "ca4508e1-0cae-4e50-ae34-3f45c46e2180",
  name: "Test Founder",
  email: "founder@example.com",
  company: "Example",
  role: "founder",
  brief: "A custom AI tool to help a small team review support requests.",
  budget: "exploring",
  timeline: "exploring",
  consent: true,
  website: "",
};

describe("private client intake", () => {
  it("accepts founders and partners and normalizes contact fields", () => {
    for (const role of ["founder", "partner"]) {
      const result = intakeSchema.parse({
        ...valid,
        role,
        name: "  Test Founder  ",
        email: " founder@example.com ",
      });
      expect(result.name).toBe("Test Founder");
      expect(result.email).toBe("founder@example.com");
    }
  });
  it("requires explicit contact consent", () => {
    expect(intakeSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
    expect(intakeSchema.safeParse({ ...valid, consent: undefined }).success).toBe(false);
  });
  it("rejects invalid, oversized, and spam submissions", () => {
    for (const override of [
      { email: "bad" },
      { name: "x" },
      { brief: "too short" },
      { brief: "x".repeat(3001) },
      { company: "x".repeat(121) },
      { role: "admin" },
      { budget: "free-build" },
      { timeline: "tomorrow" },
      { id: "bad" },
      { website: "spam" },
    ])
      expect(intakeSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });
  it("treats a duplicate request ID as saved without private readback", () => {
    expect(intakeSaveResult(null)).toEqual({ saved: true });
    expect(intakeSaveResult("23505")).toEqual({ saved: true });
    expect(intakeSaveResult("42501")).toEqual({ saved: false });
  });
});
