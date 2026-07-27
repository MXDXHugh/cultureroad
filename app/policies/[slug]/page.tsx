import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPolicy, POLICY_DRAFT_NOTICE } from "@/content/policies";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (!policy) return { title: "页面未找到", robots: { index: false } };
  return {
    title: policy.titleZh,
    description: policy.summaryZh,
    alternates: { canonical: `/policies/${policy.slug}` },
  };
}

export default async function PolicyPage({ params }: Props) {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (!policy) notFound();
  const { locale, dictionary } = await getDictionary();

  return (
    <main id="main-content" className="page-shell prose-page">
      <div className="container prose-layout">
        <aside>
          <Link className="brand policy-mark" href="/">
            <span className="brand-cjk">{dictionary.brand}</span>
          </Link>
          <nav aria-label={locale === "en" ? "Policy navigation" : "政策导航"}>
            <Link href="/policies/eligibility">{dictionary.footer.eligibility}</Link>
            <Link href="/policies/pay-transparency">{dictionary.footer.salary}</Link>
            <Link href="/policies/privacy">{dictionary.footer.privacy}</Link>
            <Link href="/policies/terms">{dictionary.footer.terms}</Link>
            <Link href="/policies/reporting-appeals">{dictionary.footer.reporting}</Link>
          </nav>
        </aside>
        <article>
          <header className="prose-header">
            <p className="section-kicker">Policy draft / 政策草案</p>
            <h1>{locale === "en" ? policy.titleEn : policy.titleZh}</h1>
            <p className="prose-summary">{locale === "en" ? policy.summaryEn : policy.summaryZh}</p>
            <p className="policy-date">
              {locale === "en" ? "Last updated" : "最后更新"}:{" "}
              <time dateTime={policy.updated}>{formatDate(policy.updated, locale)}</time>
            </p>
          </header>
          <div className="draft-notice" role="note">
            <strong>{locale === "en" ? "Legal review required" : "上线前须法律审查"}</strong>
            <p>{locale === "en" ? POLICY_DRAFT_NOTICE.en : POLICY_DRAFT_NOTICE.zh}</p>
          </div>
          {policy.sections.map((section) => (
            <section key={section.headingEn}>
              <h2>{locale === "en" ? section.headingEn : section.headingZh}</h2>
              {(locale === "en" ? section.paragraphsEn : section.paragraphsZh).map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
