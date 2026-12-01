import { createFieldNoteResendRuntime } from "./field-note-runtime.mjs";

const hostname = "notes.jussco.company";
const path = "/api/field-note/sync";
const reply = (state, status) =>
  Response.json(
    { state },
    {
      status,
      headers: {
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );

// Preserve the existing Worker and scheduled handler. No root-level Notes route.
export function mountFieldNote(audience, createSync = createFieldNoteResendRuntime) {
  return {
    ...audience,
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      if (url.hostname === hostname || url.pathname === path) {
        if (url.origin !== `https://${hostname}` || url.pathname !== path || url.search)
          return reply("not_found", 404);
        try {
          return await (
            await createSync(env)
          )(request);
        } catch {
          return reply("unavailable", 503);
        }
      }
      return audience.fetch(request, env, ctx);
    },
  };
}
