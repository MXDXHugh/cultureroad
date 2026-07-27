import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";

export function SiteFooter({ dictionary }: { dictionary: Dictionary }) {
  const links = [
    [dictionary.footer.about, "/about"],
    [dictionary.nav.opportunities, "/opportunities"],
    [dictionary.footer.eligibility, "/policies/eligibility"],
    [dictionary.footer.salary, "/policies/pay-transparency"],
    [dictionary.footer.accessibility, "/accessibility"],
    [dictionary.footer.privacy, "/policies/privacy"],
    [dictionary.footer.terms, "/policies/terms"],
    [dictionary.footer.reporting, "/policies/reporting-appeals"],
    [dictionary.nav.pricing, "/pricing"],
  ];

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <p className="footer-mark">{dictionary.brand}</p>
          <p>{dictionary.footer.note}</p>
        </div>
        <nav aria-label="Footer">
          <p className="section-kicker">Information</p>
          <ul>
            {links.map(([label, href]) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="section-kicker">{dictionary.footer.contact}</p>
          <a href="mailto:hello@culturepath.example">hello@culturepath.example</a>
          <p className="footer-social">
            {dictionary.footer.social}: <span>LinkedIn · WeChat · Instagram</span>
          </p>
        </div>
      </div>
      <div className="container footer-bottom">
        <p>© 2026 CulturePath / 艺途</p>
        <p>Built for fair, accessible cultural work.</p>
      </div>
    </footer>
  );
}
