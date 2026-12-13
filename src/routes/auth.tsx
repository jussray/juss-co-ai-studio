import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Juss & Co" },
      { name: "description", content: "Sign in or create your Juss & Co account." },
      { property: "og:title", content: "Sign in — Juss & Co" },
      { property: "og:description", content: "Sign in or create your Juss & Co account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState<"google" | "lovable" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || socialBusy) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.session && !data.session.user.is_anonymous) {
          await navigate({ to: "/" });
        } else {
          setMsg("Check your email to confirm your account, then sign in.");
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setMsg("If that email has an account, a reset link is on its way.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: "/" });
      }
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "lovable") {
    if (busy || socialBusy) return;
    setSocialBusy(provider);
    setErr(null);
    setMsg(null);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      // The generated adapter can return success even if setSession returned an error.
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();
      if (
        error ||
        !session ||
        session.user.is_anonymous ||
        !("tokens" in result) ||
        session.access_token !== result.tokens?.access_token
      ) {
        throw new Error("OAuth session was not established");
      }
      await navigate({ to: "/" });
    } catch {
      const name = provider === "lovable" ? "Lovable" : "Google";
      setErr(
        `Couldn't finish signing in with ${name}. Try again or use a sign-in method already linked to your account.`,
      );
    } finally {
      setSocialBusy(null);
    }
  }

  const title =
    mode === "signup"
      ? "Create your account"
      : mode === "forgot"
        ? "Reset your password"
        : "Welcome back";

  return (
    <section className="container-page py-20">
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8">
        <h1 className="text-4xl">{title}</h1>
        {mode !== "forgot" && (
          <div className="mt-6 grid gap-3">
            <Button
              variant="outline"
              disabled={busy || socialBusy !== null}
              onClick={() => void social("google")}
            >
              Continue with Google
            </Button>
            <Button
              variant="outline"
              disabled={busy || socialBusy !== null}
              onClick={() => void social("lovable")}
            >
              Continue with Lovable
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              If Lovable says it can’t load your SSO provider, come back here and use Google or
              email if that method is already linked to your account.
            </p>
          </div>
        )}
        <form onSubmit={(e) => void submit(e)} className="mt-4 grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" && (
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {err && (
            <p role="alert" className="text-sm text-destructive">
              {err}
            </p>
          )}
          {msg && <p className="text-sm text-primary">{msg}</p>}
          <Button type="submit" disabled={busy || socialBusy !== null}>
            {mode === "signup" ? "Sign up" : mode === "forgot" ? "Send reset link" : "Sign in"}
          </Button>
        </form>
        <div className="mt-6 flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
          {mode === "signin" ? (
            <>
              <button
                type="button"
                disabled={busy || socialBusy !== null}
                className="underline"
                onClick={() => setMode("signup")}
              >
                Create an account
              </button>
              <button
                type="button"
                disabled={busy || socialBusy !== null}
                className="underline"
                onClick={() => setMode("forgot")}
              >
                Forgot password?
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy || socialBusy !== null}
              className="underline"
              onClick={() => setMode("signin")}
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
