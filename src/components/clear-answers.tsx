import { Link } from "@tanstack/react-router";
import type { ClearAnswer } from "@/lib/search-answers";

export function ClearAnswers({ answers }: { answers: ClearAnswer[] }) {
  return (
    <section className="section faq" aria-label="Clear answers">
      <h2 className="section-title">A few clear answers.</h2>
      {answers.map((answer) => (
        <section key={answer.q} className="mb-6">
          <h3 className="text-lg text-primary mb-2">{answer.q}</h3>
          <p className="intro-copy">{answer.a}</p>
          <Link to={answer.to} className="text-link mt-3">
            {answer.link} →
          </Link>
        </section>
      ))}
    </section>
  );
}
