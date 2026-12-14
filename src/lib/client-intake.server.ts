import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { intakeSaveResult, type ClientIntake } from "./client-intake";

export async function saveClientInquiry(data: ClientIntake) {
  const url = process.env["SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"];
  const key =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ?? import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return { saved: false };
  // Insert-only RLS: no privileged client, private reads, or returned inquiry rows.
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { website: _honeypot, ...row } = data;
  const { error } = await client.from("client_inquiries").insert(row);
  return intakeSaveResult(error?.code ?? null);
}
