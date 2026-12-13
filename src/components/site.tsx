import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthUser } from "@/hooks/use-auth";
import { useState } from "react";
import {
  Crown,
  ArrowUpRight,
  Menu,
  X,
  GitBranch,
  Command,
  Orbit,
  Sparkles,
  ArrowRight,
  Mail,
  HeartHandshake,
  BookOpen,
  Wallet,
  Film,
  Image,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { projects, articles } from "@/lib/content";
function AccountControl() {
  const user = useAuthUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  if (!user) {
    return (
      <Button variant="ghost" asChild>
        <Link to="/auth">Sign in</Link>
      </Button>
    );
  }
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <>
      <Button variant="ghost" asChild>
        <Link to="/account">Account</Link>
      </Button>
      <Button variant="ghost" onClick={() => void signOut()} title={user.email ?? undefined}>
        Sign out
      </Button>
    </>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="container-page header-inner">
        <Link to="/" className="wordmark" aria-label="Juss & Co home">
          <Crown strokeWidth={1.3} />
          <div>
            <div className="brand-name">Juss & Co</div>
            <div className="brand-sub">Creative technology</div>
          </div>
        </Link>
        <nav
          aria-label="Main navigation"
          className={`nav-links ${open ? "is-open" : ""}`}
          onClick={() => setOpen(false)}
        >
          <Link to="/" activeOptions={{ exact: true }}>
            Home
          </Link>
          <Link to="/projects">The builds</Link>
          <Link to="/journal">The journal</Link>
          <Link to="/about">Our world</Link>
          <Link to="/try">Try it</Link>
          <Link to="/lab">
            Ask AI <Sparkles className="inline size-3" />
          </Link>
        </nav>
        <AccountControl />
        <Button variant="outline" className="header-newsletter" asChild>
          <Link to="/newsletter">
            The newsletter <ArrowUpRight />
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="mobile-menu"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </Button>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container-page">
        <div className="footer-top">
          <Link to="/" className="wordmark">
            <Crown strokeWidth={1.3} />
            <div className="brand-name">Juss & Co</div>
          </Link>
          <p>Turn thoughts into living works.</p>
          <div className="footer-links">
            <a href="https://github.com/Jussray" target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight className="inline size-3" />
            </a>
            <a href="https://jussco.company" target="_blank" rel="noreferrer">
              Juss & Co company <ArrowUpRight className="inline size-3" />
            </a>
            <Link to="/about">About</Link>
            <Link to="/build-with-us">Build with us</Link>
            <Link to="/try">Try it</Link>
            <Link to="/newsletter">Newsletter</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Juss & Co. Thoughtfully built. Always becoming.</span>
          <span>AI · Ideas · Building in public</span>
        </div>
      </div>
    </footer>
  );
}
export function ProjectIcon({ slug }: { slug: string }) {
  if (slug.startsWith("sekret-bip")) return <HeartHandshake />;
  if (slug === "storyengine") return <BookOpen />;
  if (slug === "jusspay") return <Wallet />;
  if (slug === "make-video") return <Film />;
  if (slug === "make-image") return <Image />;
  return slug === "fcr" ? (
    <Command />
  ) : slug === "chief" ? (
    <Crown />
  ) : slug === "sol" ? (
    <Orbit />
  ) : (
    <Sparkles />
  );
}
export function ProjectCards() {
  return (
    <div className="project-grid">
      {projects.map((p) => (
        <Link key={p.slug} to="/projects/$slug" params={{ slug: p.slug }} className="project-card">
          <div className="project-art" data-project={p.slug}>
            <span className="project-code">{p.code} / JUSS & CO</span>
            <ProjectIcon slug={p.slug} />
          </div>
          <div className="project-body">
            <h3>{p.name}</h3>
            <p>{p.description}</p>
            <div className="project-meta">
              <span>
                <span className="status-dot mr-1.5" />
                {p.status}
              </span>
              <span>
                Explore <ArrowUpRight className="inline" />
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
export function ArticleCards({ items = articles }: { items?: typeof articles }) {
  return (
    <div className="article-grid">
      {items.map((a) => (
        <Link to="/journal/$slug" params={{ slug: a.slug }} key={a.slug} className="article-card">
          <div className="article-image" data-art={a.art}>
            <img
              src="/images/juss-world.jpg"
              alt="The celestial Juss & Co world: mountains, lake, and illuminated paths"
              loading="lazy"
            />
          </div>
          <div className="article-category">{a.category}</div>
          <h3>{a.title}</h3>
          <p>{a.description}</p>
          <div className="article-info">
            <span>Juss & Co journal</span>
            <span>·</span>
            <span>{a.read}</span>
            <ArrowUpRight className="ml-auto size-4 text-primary" />
          </div>
        </Link>
      ))}
    </div>
  );
}
export function NewsletterBand() {
  return (
    <section className="newsletter-band">
      <div className="container-page newsletter-inner">
        <div>
          <div className="eyebrow">
            <Mail className="size-3" /> A little signal. Less noise.
          </div>
          <h2>The next chapter, in your inbox.</h2>
          <p>AI ideas. Honest build notes. What’s next for Juss & Co.</p>
        </div>
        <div>
          <form className="newsletter-form" onSubmit={(e) => e.preventDefault()}>
            <input
              type="email"
              aria-label="Email address"
              placeholder="Your email address"
              disabled
            />
            <Button disabled>
              Join the list <ArrowRight />
            </Button>
          </form>
          <div className="newsletter-disclosure">
            Opening soon on Beehiiv. Sign-ups are not open yet.
          </div>
        </div>
      </div>
    </section>
  );
}
export function SectionHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="section-top">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}
export function SourceBadge() {
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      <GitBranch className="size-3 text-primary" /> Public source, not proof of launch
    </span>
  );
}
