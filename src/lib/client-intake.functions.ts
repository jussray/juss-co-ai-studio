import { createServerFn } from "@tanstack/react-start";
import { intakeSchema } from "./client-intake";

export const submitClientInquiry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => intakeSchema.parse(input))
  .handler(async ({ data }) => {
    const { saveClientInquiry } = await import("./client-intake.server");
    return saveClientInquiry(data);
  });
