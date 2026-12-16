import { ClearAnswers } from "@/components/clear-answers";
import { inquiryAnswer, founderAnswer, paymentAnswer } from "@/lib/search-answers";
import { BillingCatalogPanel } from "@/components/billing-catalog-panel";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/content";
import { intakeSchema, type ClientIntake } from "@/lib/client-intake";
import { submitClientInquiry } from "@/lib/client-intake.functions";

export const Route = createFileRoute("/build-with-us")({
  head: () =>
    pageHead(
      "Custom AI Build & Partnership Inquiry",
      "Share a custom AI build idea or partnership brief with Juss & Co. An inquiry starts a review; it is not a booking, quote or delivery promise.",
      { path: "/build-with-us" },
    ),
  component: ClientIntakePage,
});

function ClientIntakePage() {
  const hydrated = useHydrated();
  const submit = useServerFn(submitClientInquiry);
  const mutation = useMutation({ mutationFn: (input: ClientIntake) => submit({ data: input }) });
  const [requestId, setRequestId] = useState("");
  const [validation, setValidation] = useState("");
  const [consent, setConsent] = useState(false);
  const saved = mutation.data?.saved === true;

  function send(form: HTMLFormElement) {
    const fields = new FormData(form);
    const id = requestId || crypto.randomUUID();
    setRequestId(id);
    const parsed = intakeSchema.safeParse({
      id,
      name: fields.get("name"),
      email: fields.get("email"),
      company: fields.get("company"),
      role: fields.get("role"),
      brief: fields.get("brief"),
      budget: fields.get("budget"),
      timeline: fields.get("timeline"),
      consent,
      website: fields.get("website"),
    });
    if (!parsed.success) {
      setValidation(parsed.error.issues[0]?.message ?? "Please check your details.");
      return;
    }
    setValidation("");
    mutation.mutate(parsed.data);
  }

  return (
    <div className="container-page page-content">
      <div className="page-heading">
        <div className="eyebrow">Your idea. A thoughtful next step.</div>
        <h1>Let’s build something useful.</h1>
        <p>
          For founders with a problem worth solving and partners ready to explore a custom AI build.
        </p>
      </div>
      <div className="project-detail-grid">
        <section className="chat-panel min-w-0" aria-label="Custom AI build inquiry">
          {saved ? (
            <div role="status" className="space-y-5">
              <CheckCircle2 className="size-9 text-primary" />
              <h2 className="section-title">Your request is saved.</h2>
              <p>
                Thank you. Your brief is ready for Juss & Co to review. This is an inquiry, not a
                booking or a commitment.
              </p>
              <p className="text-sm text-muted-foreground break-all">
                Request reference: {requestId}
              </p>
              <p className="text-sm text-muted-foreground">
                No confirmation email was sent. Keep this reference for your records.
              </p>
              <Button variant="outline" asChild>
                <Link to="/try">
                  Try the prompt sandboxes <ArrowRight />
                </Link>
              </Button>
            </div>
          ) : (
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                send(event.currentTarget);
              }}
            >
              <h2 className="section-title">Tell us what you have in mind.</h2>
              <fieldset disabled={mutation.isPending} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block space-y-2">
                    Your name
                    <input
                      className="search-input"
                      name="name"
                      autoComplete="name"
                      minLength={2}
                      maxLength={100}
                      required
                    />
                  </label>
                  <label className="block space-y-2">
                    Email
                    <input
                      className="search-input"
                      type="email"
                      name="email"
                      autoComplete="email"
                      maxLength={254}
                      required
                    />
                  </label>
                </div>
                <label className="block space-y-2">
                  Company or project (optional)
                  <input
                    className="search-input"
                    name="company"
                    autoComplete="organization"
                    maxLength={120}
                  />
                </label>
                <label className="block space-y-2">
                  I’m reaching out as
                  <select name="role" className="search-input" defaultValue="founder">
                    <option value="founder">A founder</option>
                    <option value="partner">A partner</option>
                    <option value="other">Something else</option>
                  </select>
                </label>
                <label className="block space-y-2">
                  What would you like to build?
                  <textarea
                    className="search-input min-h-36"
                    name="brief"
                    minLength={20}
                    maxLength={3000}
                    required
                    placeholder="Who needs it? What should it help them do? What have you tried?"
                  />
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block space-y-2">
                    Budget range (USD)
                    <select name="budget" className="search-input" defaultValue="exploring">
                      <option value="exploring">Still exploring</option>
                      <option value="under-5k">Under $5,000</option>
                      <option value="5k-15k">$5,000–$15,000</option>
                      <option value="15k-plus">$15,000+</option>
                    </select>
                  </label>
                  <label className="block space-y-2">
                    Ideal timeline
                    <select name="timeline" className="search-input" defaultValue="exploring">
                      <option value="exploring">Still exploring</option>
                      <option value="this-month">This month</option>
                      <option value="next-quarter">Next quarter</option>
                    </select>
                  </label>
                </div>
                <div hidden aria-hidden="true">
                  <label>
                    Leave this blank
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                </div>
                <p className="text-sm text-muted-foreground">
                  Your name, email, and brief are stored privately in Juss & Co’s inquiry records.
                  Used only to review and respond to this request, not for newsletter enrollment. Do
                  not include passwords, keys, or confidential customer data. Budget ranges are
                  preferences, not prices or quotes.
                </p>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    className="mt-1 shrink-0 accent-primary"
                    type="checkbox"
                    checked={consent}
                    required
                    onChange={(event) => setConsent(event.target.checked)}
                  />
                  <span>
                    I agree to Juss & Co storing my details and contacting me about this request.
                  </span>
                </label>
                <Button type="submit" disabled={!hydrated || mutation.isPending}>
                  {mutation.isPending ? "Saving your request…" : "Send build inquiry"}
                  <ArrowRight />
                </Button>
              </fieldset>
              {validation && (
                <p role="alert" className="error-note">
                  {validation}
                </p>
              )}
              {(mutation.isError || mutation.data?.saved === false) && (
                <p role="alert" className="error-note">
                  Your request could not be saved. Your details are still here; please try again.
                </p>
              )}
            </form>
          )}
        </section>
        <aside className="space-y-7 min-w-0">
          <div className="eyebrow">
            <ShieldCheck className="size-4" /> Founder-led. Scope first.
          </div>
          <h2 className="section-title">
            Start with the problem.
            <br />
            Not the buzzword.
          </h2>
          <p className="intro-copy">
            Tell us what people need, where work gets stuck, and what a useful first version would
            look like. A focused brief makes the conversation better.
          </p>
          <p className="intro-copy">
            Jussray built the Juss & Co ecosystem. This inquiry does not grant access to private
            systems or promise a delivery date.
          </p>
          <Button variant="outline" asChild>
            <Link to="/try">
              Explore a prompt first <ArrowRight />
            </Link>
          </Button>
        </aside>
      </div>
      <BillingCatalogPanel />
      <ClearAnswers answers={[inquiryAnswer, founderAnswer, paymentAnswer]} />
    </div>
  );
}
