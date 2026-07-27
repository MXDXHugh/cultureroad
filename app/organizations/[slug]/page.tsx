import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JobCard } from "@/components/JobCard";
import { getOrganizationBySlug } from "@/db/repository";
import { getPublicSiteUrl } from "@/lib/env";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getOrganizationBySlug(slug);
  if (!data) return { title: "组织未找到", robots: { index: false } };
  return {
    title: data.organization.name,
    description: data.organization.summary?.slice(0, 155),
    alternates: { canonical: `/organizations/${data.organization.slug}` },
    openGraph: {
      type: "website",
      url: `/organizations/${data.organization.slug}`,
      title: data.organization.name,
      description: data.organization.summary?.slice(0, 180),
    },
  };
}

export default async function OrganizationPage({ params }: Props) {
  const { slug } = await params;
  const [data, { locale, dictionary }] = await Promise.all([
    getOrganizationBySlug(slug),
    getDictionary(),
  ]);
  if (!data) notFound();
  const { organization, jobs } = data;
  const name =
    locale === "en" && organization.nameEn ? organization.nameEn : organization.name;
  const verified = organization.verificationStatus === "verified";
  const siteUrl = getPublicSiteUrl();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url: organization.websiteUrl ?? undefined,
    address: {
      "@type": "PostalAddress",
      addressLocality: organization.city ?? undefined,
      addressCountry: organization.country ?? undefined,
    },
    description: organization.summary ?? undefined,
  };
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "CulturePath", item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: dictionary.nav.organizations,
        item: `${siteUrl}/organizations`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name,
        item: `${siteUrl}/organizations/${organization.slug}`,
      },
    ],
  };

  return (
    <main id="main-content" className="organization-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c"),
        }}
      />
      <div className="organization-cover" aria-hidden="true">
        <div className="container">
          <span>{name.slice(0, 1)}</span>
          <span>Culture / Practice / People</span>
        </div>
      </div>
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">{dictionary.brand}</Link>
          <span aria-hidden="true">/</span>
          <Link href="/organizations">{dictionary.nav.organizations}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{name}</span>
        </nav>
        <header className="organization-header">
          <div className="organization-logo-placeholder" aria-hidden="true">
            {name.slice(0, 1)}
          </div>
          <div>
            {verified && (
              <p className="verified-label">
                <span aria-hidden="true">✓</span> {dictionary.jobs.verified}
              </p>
            )}
            <h1>{name}</h1>
            <p>
              {locale === "en" ? organization.disciplineEn : organization.disciplineZh}
            </p>
          </div>
        </header>

        <div className="organization-profile-grid">
          <article>
            <ProfileSection
              number="01"
              title={locale === "en" ? "About" : "机构简介"}
              body={organization.summary}
            />
            <ProfileSection
              number="02"
              title={locale === "en" ? "Mission" : "使命"}
              body={organization.mission}
            />
            <ProfileSection
              number="03"
              title={locale === "en" ? "Accessibility" : "无障碍说明"}
              body={organization.accessibilityStatement}
            />
          </article>
          <aside className="organization-details">
            <h2>{locale === "en" ? "Organization details" : "机构信息"}</h2>
            <dl>
              <div>
                <dt>{locale === "en" ? "Type" : "类型"}</dt>
                <dd>{organization.organizationType}</dd>
              </div>
              <div>
                <dt>{locale === "en" ? "Size" : "规模"}</dt>
                <dd>{organization.sizeBand}</dd>
              </div>
              <div>
                <dt>{locale === "en" ? "Location" : "地点"}</dt>
                <dd>
                  {organization.city}, {organization.country}
                </dd>
              </div>
              <div>
                <dt>{locale === "en" ? "Website" : "网站"}</dt>
                <dd>
                  {organization.websiteUrl && (
                    <a href={organization.websiteUrl} rel="noopener noreferrer" target="_blank">
                      {locale === "en" ? "Visit external site ↗" : "访问外部网站 ↗"}
                    </a>
                  )}
                </dd>
              </div>
              <div>
                <dt>{locale === "en" ? "Social" : "社交链接"}</dt>
                <dd>LinkedIn · Instagram · WeChat</dd>
              </div>
            </dl>
            <p className="verification-explainer">
              {locale === "en"
                ? "Verified after reviewing organization identity and submitted evidence. This status can be suspended after material changes or reports."
                : "平台根据组织身份和提交材料完成人工核验；关键资料变更或举报调查期间，状态可能暂停。"}
            </p>
          </aside>
        </div>

        <section className="organization-open-jobs">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Open roles</p>
              <h2>{locale === "en" ? "Current openings" : "当前开放职位"}</h2>
            </div>
            <p className="section-aside">
              {jobs.length} {locale === "en" ? "open roles" : "个公开职位"}
            </p>
          </div>
          {jobs.length ? (
            <div className="job-list">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} dictionary={dictionary} locale={locale} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h2>{locale === "en" ? "No current openings" : "目前没有开放职位"}</h2>
              <Link className="arrow-link" href="/jobs">
                {locale === "en" ? "Explore other jobs" : "浏览其他职位"} →
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function ProfileSection({
  number,
  title,
  body,
}: {
  number: string;
  title: string;
  body: string | null;
}) {
  if (!body) return null;
  return (
    <section className="profile-section">
      <div>
        <span>{number}</span>
        <h2>{title}</h2>
      </div>
      <p>{body}</p>
    </section>
  );
}
