import type { Metadata } from "next";
import Link from "next/link";
import { listVerifiedOrganizations } from "@/db/repository";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "经过验证的文化招聘组织",
  description: "浏览经过真实性审核的艺术、文化、创意和遗产行业招聘组织。",
  alternates: { canonical: "/organizations" },
};

export default async function OrganizationsPage() {
  const [{ locale, dictionary }, organizations] = await Promise.all([
    getDictionary(),
    listVerifiedOrganizations(),
  ]);

  return (
    <main id="main-content" className="page-shell">
      <div className="container">
        <header className="page-header">
          <div>
            <p className="section-kicker">Organizations / 机构</p>
            <h1>{dictionary.home.verified}</h1>
          </div>
          <p className="page-header-copy">
            {locale === "en"
              ? "Verification reflects an administrative authenticity review. It is not a paid endorsement or a guarantee of workplace quality."
              : "验证标识表示平台已完成人工真实性核验；它不是付费背书，也不代表对工作环境作出保证。"}
          </p>
        </header>
        <div className="organization-directory">
          {organizations.map((organization, index) => (
            <article key={organization.id}>
              <span className="organization-index">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <p className="verified-label">
                  <span aria-hidden="true">✓</span> {dictionary.jobs.verified}
                </p>
                <h2>
                  <Link href={`/organizations/${organization.slug}`}>
                    {locale === "en" && organization.nameEn
                      ? organization.nameEn
                      : organization.name}
                  </Link>
                </h2>
              </div>
              <div className="organization-meta">
                <p>{locale === "en" ? organization.disciplineEn : organization.disciplineZh}</p>
                <p>
                  {organization.city}, {organization.country}
                </p>
              </div>
              <Link className="arrow-link" href={`/organizations/${organization.slug}`}>
                {locale === "en" ? "View profile" : "查看主页"} <span aria-hidden="true">↗</span>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
