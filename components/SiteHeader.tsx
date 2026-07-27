import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import type { Dictionary, Locale } from "@/lib/i18n";

export async function SiteHeader({
  dictionary,
  locale,
}: {
  dictionary: Dictionary;
  locale: Locale;
}) {
  const user = await getCurrentUser();
  const roleAction = user
    ? user.role === "recruiter"
      ? { href: "/dashboard/recruiter/jobs/new", label: dictionary.nav.postJob }
      : user.role === "admin"
        ? { href: "/dashboard/admin", label: dictionary.nav.reviews }
        : {
            href: "/dashboard/seeker/applications",
            label: dictionary.nav.applications,
          }
    : {
        href: "/auth/register?role=recruiter",
        label: dictionary.nav.forEmployers,
      };

  return (
    <header className="site-header">
      <div className="utility-bar">
        <div className="container utility-inner">
          <p>{dictionary.home.eyebrow}</p>
          <form action="/api/locale" method="post">
            <input type="hidden" name="locale" value={locale === "en" ? "zh-CN" : "en"} />
            <button className="text-button" type="submit">
              <span aria-hidden="true">文 / A</span>
              <span>{dictionary.common.language}</span>
            </button>
          </form>
        </div>
      </div>
      <div className="container header-main">
        <Link className="brand" href="/" aria-label={`${dictionary.brand} — ${dictionary.brandLine}`}>
          <span className="brand-cjk">{dictionary.brand}</span>
          <span className="brand-divider" aria-hidden="true" />
          <span className="brand-en">{dictionary.brandLine}</span>
        </Link>

        <nav className="desktop-nav" aria-label={locale === "en" ? "Primary navigation" : "主导航"}>
          <Link href="/jobs">{dictionary.nav.jobs}</Link>
          <Link href="/opportunities">{dictionary.nav.opportunities}</Link>
          <Link href="/organizations">{dictionary.nav.organizations}</Link>
          <Link href="/resources">{dictionary.nav.resources}</Link>
          <Link href="/policies/eligibility">{dictionary.nav.policies}</Link>
        </nav>

        <div className="header-actions">
          {user ? (
            <Link className="account-link" href="/dashboard">
              <span className="account-dot" aria-hidden="true" />
              {user.displayName}
            </Link>
          ) : (
            <Link className="account-link" href="/auth/sign-in">
              {dictionary.nav.signIn}
            </Link>
          )}
          <Link className="button button-small button-dark desktop-only" href={roleAction.href}>
            {roleAction.label}
          </Link>
          <details className="mobile-menu">
            <summary aria-label={dictionary.common.menu}>
              <span />
              <span />
            </summary>
            <nav aria-label={locale === "en" ? "Mobile navigation" : "移动端导航"}>
              <Link href="/jobs">{dictionary.nav.jobs}</Link>
              <Link href="/opportunities">{dictionary.nav.opportunities}</Link>
              <Link href="/organizations">{dictionary.nav.organizations}</Link>
              <Link href="/resources">{dictionary.nav.resources}</Link>
              <Link href="/policies/eligibility">{dictionary.nav.policies}</Link>
              <Link href="/pricing">{dictionary.nav.pricing}</Link>
              <Link href="/dashboard">{dictionary.nav.dashboard}</Link>
              <Link href={roleAction.href}>{roleAction.label}</Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
