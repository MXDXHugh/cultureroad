import Link from "next/link";
import type { ReactNode } from "react";

export function AuthShell({
  eyebrow,
  title,
  intro,
  children,
  aside,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
  aside: ReactNode;
}) {
  return (
    <main id="main-content" className="auth-page">
      <div className="container auth-grid">
        <section className="auth-main">
          <Link className="auth-back" href="/">
            ← CulturePath / 艺途
          </Link>
          <header>
            <p className="section-kicker">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{intro}</p>
          </header>
          {children}
        </section>
        <aside className="auth-aside">{aside}</aside>
      </div>
    </main>
  );
}
