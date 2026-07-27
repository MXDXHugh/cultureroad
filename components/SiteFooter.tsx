import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";

export function SiteFooter({ dictionary }: { dictionary: Dictionary }) {
  const policyLinks = [
    [dictionary.footer.eligibility, "/policies/eligibility"],
    [dictionary.footer.salary, "/policies/pay-transparency"],
    [dictionary.footer.accessibility, "/accessibility"],
  ];
  const legalLinks = [
    [dictionary.footer.about, "/about"],
    [dictionary.footer.privacy, "/policies/privacy"],
    [dictionary.footer.terms, "/policies/terms"],
    [dictionary.footer.reporting, "/policies/reporting-appeals"],
  ];
  const actionLinks = [
    [dictionary.nav.jobs, "/jobs"],
    [dictionary.nav.opportunities, "/opportunities"],
    [dictionary.nav.forEmployers, "/auth/register?role=recruiter"],
  ];

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <p className="footer-mark">{dictionary.brand}</p>
          <p>{dictionary.footer.note}</p>
        </div>
        <nav aria-label={dictionary.footer.start}>
          <p className="section-kicker">{dictionary.footer.start}</p>
          <ul>
            {actionLinks.map(([label, href]) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={dictionary.footer.standards}>
          <p className="section-kicker">{dictionary.footer.standards}</p>
          <ul>
            {policyLinks.map(([label, href]) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={dictionary.footer.information}>
          <p className="section-kicker">{dictionary.footer.information}</p>
          <ul>
            {legalLinks.map(([label, href]) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="container footer-bottom">
        <p>© 2026 CulturePath / 艺途</p>
        <Link href="/pricing">{dictionary.nav.pricing} →</Link>
      </div>
    </footer>
  );
}
