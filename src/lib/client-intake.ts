import { z } from "zod";

export const intakeSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  email: z.string().trim().email("Please enter a valid email.").max(254),
  company: z.string().trim().max(120),
  role: z.enum(["founder", "partner", "other"]),
  brief: z.string().trim().min(20, "Tell us a little more (at least 20 characters).").max(3000),
  budget: z.enum(["exploring", "under-5k", "5k-15k", "15k-plus"]),
  timeline: z.enum(["exploring", "this-month", "next-quarter"]),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Please agree to be contacted about your request." }),
  }),
  website: z.string().max(0),
});

export type ClientIntake = z.infer<typeof intakeSchema>;

// Transport retries keep the same random request ID; no private readback is required.
export function intakeSaveResult(code: string | null) {
  return { saved: code === null || code === "23505" };
}
