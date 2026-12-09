import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Your account — Juss & Co" },
      { name: "description", content: "Manage your Juss & Co profile." },
      { property: "og:title", content: "Your account — Juss & Co" },
      { property: "og:description", content: "Manage your Juss & Co profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getUser();
      const u = data.user;
      if (!u) return;
      setUserId(u.id);
      setEmail(u.email ?? "");
      const { data: p } = await supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("id", u.id)
        .maybeSingle();
      setName(p?.display_name ?? "");
      setAvatar(p?.avatar_url ?? "");
    })();
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!userId) return;
    const { error } = await supabase
      .from("profiles")
      .upsert({
        id: userId,
        display_name: name.trim() || null,
        avatar_url: avatar.trim() || null,
        updated_at: new Date().toISOString(),
      });
    setStatus(error ? "Couldn't save. Please try again." : "Saved.");
  }

  return (
    <section className="container-page py-20">
      <form
        onSubmit={(e) => void save(e)}
        className="mx-auto grid max-w-md gap-4 rounded-2xl border border-border bg-card p-8"
      >
        <h1 className="text-4xl">Your profile</h1>
        <p className="text-sm text-muted-foreground">{email}</p>
        {avatar && <img src={avatar} alt="" className="size-16 rounded-full object-cover" />}
        <div className="grid gap-2">
          <Label htmlFor="name">Display name</Label>
          <Input id="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="avatar">Avatar image link</Label>
          <Input
            id="avatar"
            type="url"
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
            placeholder="https://…"
          />
        </div>
        {status && <p className="text-sm text-primary">{status}</p>}
        <Button type="submit">Save profile</Button>
      </form>
    </section>
  );
}
