import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — Juss & Co" },
      { name: "description", content: "Choose a new password for your Juss & Co account." },
      { property: "og:title", content: "Set a new password — Juss & Co" },
      { property: "og:description", content: "Choose a new password for your Juss & Co account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setErr(error.message);
    else await navigate({ to: "/" });
  }

  return (
    <section className="container-page py-20">
      <form
        onSubmit={(e) => void submit(e)}
        className="mx-auto grid max-w-md gap-4 rounded-2xl border border-border bg-card p-8"
      >
        <h1 className="text-4xl">Set a new password</h1>
        <div className="grid gap-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {err && (
          <p role="alert" className="text-sm text-destructive">
            {err}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          Save password
        </Button>
      </form>
    </section>
  );
}
