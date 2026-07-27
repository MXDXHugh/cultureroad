import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JobActionBar } from "@/components/JobActionBar";
import { JobCard } from "@/components/JobCard";
import { getJobBySlug, getRelatedJobs } from "@/db/repository";
import { getDictionary } from "@/lib/i18n";
import {
  employmentTypeLabel,
  experienceLabel,
  formatDate,
  formatSalary,
  workModeLabel,
} from "@/lib/format";
import { getPublicSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

type JobPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: JobPageProps): Promise<Metadata> {
  const { slug } = await params;
  const job = await getJobBySlug(slug);
  if (!job) return { title: "职位未找到", robots: { index: false } };
  const archiveNoindexAt = new Date(job.applicationDeadline).getTime() + 30 * 86_400_000;
  const indexable =
    job.status === "published" ||
    (job.status === "expired" && Date.now() < archiveNoindexAt);
  return {
    title: `${job.title} — ${job.organizationName}`,
    description: job.summary.slice(0, 155),
    alternates: { canonical: `/jobs/${job.slug}` },
    robots: { index: indexable, follow: true },
    openGraph: {
      type: "article",
      url: `/jobs/${job.slug}`,
      title: `${job.title} — ${job.organizationName}`,
      description: job.summary.slice(0, 180),
    },
  };
}

export default async function JobDetailPage({ params }: JobPageProps) {
  const { slug } = await params;
  const [job, { locale, dictionary }] = await Promise.all([getJobBySlug(slug), getDictionary()]);
  if (!job) notFound();
  const related = await getRelatedJobs(job);
  const deadlinePassed = Boolean(job.isExpired);
  const accepting = job.status === "published" && !deadlinePassed;
  const visibleStatus = deadlinePassed ? "expired" : job.status;
  const organizationName =
    locale === "en" && job.organizationNameEn ? job.organizationNameEn : job.organizationName;
  const siteUrl = getPublicSiteUrl();

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: [job.summary, job.responsibilities, job.requirements].join("\n\n"),
    identifier: { "@type": "PropertyValue", name: "CulturePath", value: job.id },
    datePosted: job.publishedAt,
    validThrough: job.applicationDeadline,
    employmentType: schemaEmploymentType(job.employmentType),
    hiringOrganization: {
      "@type": "Organization",
      name: organizationName,
      url: `${siteUrl}/organizations/${job.organizationSlug}`,
      sameAs: job.organizationWebsite ?? undefined,
    },
    baseSalary: {
      "@type": "MonetaryAmount",
      currency: job.currency,
      value: {
        "@type": "QuantitativeValue",
        minValue: job.salaryMin,
        maxValue: job.salaryMax,
        unitText: job.payPeriod.toUpperCase(),
      },
    },
    jobLocationType: job.workMode === "remote" ? "TELECOMMUTE" : undefined,
    applicantLocationRequirements:
      job.workMode === "remote"
        ? { "@type": "Country", name: job.country }
        : undefined,
    jobLocation:
      job.workMode !== "remote"
        ? {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              addressLocality: job.city ?? undefined,
              addressCountry: job.country,
            },
          }
        : undefined,
    directApply: job.applicationMethod === "internal",
  };

  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "CulturePath", item: siteUrl },
      { "@type": "ListItem", position: 2, name: dictionary.jobs.title, item: `${siteUrl}/jobs` },
      { "@type": "ListItem", position: 3, name: job.title, item: `${siteUrl}/jobs/${job.slug}` },
    ],
  };

  return (
    <main id="main-content" className="job-detail-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJson(structuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJson(breadcrumbs) }}
      />
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">{dictionary.brand}</Link>
          <span aria-hidden="true">/</span>
          <Link href="/jobs">{dictionary.jobs.title}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{job.title}</span>
        </nav>

        {!accepting && (
          <div className="job-status-banner" role="status">
            <strong>
              {visibleStatus === "expired"
                ? dictionary.jobs.expired
                : visibleStatus === "paused"
                  ? locale === "en"
                    ? "Applications paused"
                    : "申请已暂停"
                  : dictionary.jobs.closed}
            </strong>
            <span>
              {locale === "en"
                ? "This listing remains available for reference, but it no longer accepts applications."
                : "此职位页面保留作历史参考，但已停止接受申请。"}
            </span>
          </div>
        )}

        <header className="job-detail-header">
          <div>
            <p className="section-kicker">{locale === "en" ? job.functionEn : job.functionZh}</p>
            <h1>{job.title}</h1>
            <p className="job-detail-org">
              <Link href={`/organizations/${job.organizationSlug}`}>{organizationName}</Link>
              {job.organizationVerified === "verified" && (
                <span className="verified-label">
                  <span aria-hidden="true">✓</span> {dictionary.jobs.verified}
                </span>
              )}
            </p>
          </div>
          <div className="job-detail-salary">
            <span>{dictionary.jobs.salary}</span>
            <strong>
              {formatSalary(job.salaryMin, job.salaryMax, job.currency, job.payPeriod, locale)}
            </strong>
            <small>
              {locale === "en"
                ? "Employer-provided range, before applicable taxes."
                : "招聘方提供的税前薪酬区间。"}
            </small>
          </div>
        </header>

        <dl className="job-detail-facts">
          <div>
            <dt>{locale === "en" ? "Location & mode" : "地点与方式"}</dt>
            <dd>
              {job.city ? `${job.city}, ` : ""}
              {job.country} · {workModeLabel(job.workMode, locale)}
            </dd>
          </div>
          <div>
            <dt>{locale === "en" ? "Contract" : "合同"}</dt>
            <dd>{employmentTypeLabel(job.employmentType, locale)}</dd>
          </div>
          <div>
            <dt>{locale === "en" ? "Experience" : "经验级别"}</dt>
            <dd>{experienceLabel(job.experienceLevel, locale)}</dd>
          </div>
          <div>
            <dt>{locale === "en" ? "Hours" : "每周工时"}</dt>
            <dd>{job.weeklyHours ? `${job.weeklyHours} h` : locale === "en" ? "Not stated" : "未说明"}</dd>
          </div>
          <div>
            <dt>{dictionary.jobs.posted}</dt>
            <dd>{formatDate(job.publishedAt, locale)}</dd>
          </div>
          <div>
            <dt>{dictionary.jobs.deadline}</dt>
            <dd>{formatDate(job.applicationDeadline, locale)}</dd>
          </div>
          <div>
            <dt>{locale === "en" ? "Expected start" : "预计开始"}</dt>
            <dd>
              {job.expectedStartDate
                ? formatDate(job.expectedStartDate, locale)
                : locale === "en"
                  ? "To be agreed"
                  : "待协商"}
            </dd>
          </div>
          <div>
            <dt>{locale === "en" ? "Vacancies" : "空缺人数"}</dt>
            <dd>{job.vacancyCount}</dd>
          </div>
        </dl>

        <div className="job-detail-layout">
          <article className="job-description">
            <JobSection number="01" title={dictionary.jobs.overview} body={job.summary} />
            <JobSection number="02" title={dictionary.jobs.responsibilities} body={job.responsibilities} />
            <JobSection number="03" title={dictionary.jobs.requirements} body={job.requirements} />
            {job.preferredQualifications && (
              <JobSection number="04" title={dictionary.jobs.preferred} body={job.preferredQualifications} />
            )}
            {job.benefits && <JobSection number="05" title={dictionary.jobs.benefits} body={job.benefits} />}
            <JobSection
              number="06"
              title={dictionary.jobs.process}
              body={job.hiringProcess ?? (locale === "en" ? "Contact the organization for details." : "请联系招聘组织了解详情。")}
            />
            <section className="job-copy-section">
              <div className="job-copy-heading">
                <span>07</span>
                <h2>{dictionary.jobs.accessibilityStatement}</h2>
              </div>
              <p>{job.ediStatement}</p>
              <p>
                <strong>{locale === "en" ? "Recruitment adjustments: " : "招聘便利安排："}</strong>
                {job.accessibilitySupport}
              </p>
              {job.visaSupport && (
                <p className="support-note">
                  {locale === "en"
                    ? "This employer indicates that visa or work authorization support may be available. Confirm scope during the process."
                    : "招聘方表示可能提供签证或工作授权支持；请在流程中确认具体范围。"}
                </p>
              )}
            </section>
            <section className="job-copy-section organization-summary">
              <div className="job-copy-heading">
                <span>08</span>
                <h2>{dictionary.jobs.organization}</h2>
              </div>
              <p>{job.organizationSummary}</p>
              <p>{job.organizationMission}</p>
              <Link className="arrow-link" href={`/organizations/${job.organizationSlug}`}>
                {locale === "en" ? "View organization profile" : "查看组织主页"} <span aria-hidden="true">→</span>
              </Link>
            </section>
          </article>
          <aside className="job-action-column">
            <JobActionBar
              jobId={job.id}
              jobSlug={job.slug}
              applicationMethod={job.applicationMethod}
              externalApplicationUrl={job.externalApplicationUrl}
              accepting={accepting}
              labels={{
                apply: dictionary.jobs.applyNow,
                external: dictionary.jobs.externalApply,
                save: dictionary.jobs.save,
                share: dictionary.jobs.share,
                report: dictionary.jobs.report,
                unavailable:
                  visibleStatus === "expired" ? dictionary.jobs.expired : dictionary.jobs.closed,
                shared: locale === "en" ? "Link copied." : "链接已复制。",
              }}
            />
            <div className="application-note">
              <p className="section-kicker">Application integrity</p>
              <p>
                {job.applicationMethod === "external_url"
                  ? locale === "en"
                    ? "You will leave CulturePath. Opening the link is recorded separately and never marked as a submitted application."
                    : "你将离开艺途。打开外链只记录为“已打开”，不会被误记为“已提交申请”。"
                  : locale === "en"
                    ? "Your resume is private and only shared with this organization after you submit."
                    : "简历默认私有，仅在你提交申请后向该招聘组织授权访问。"}
              </p>
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="related-jobs" aria-labelledby="related-title">
            <p className="section-kicker">Continue exploring</p>
            <h2 id="related-title">{dictionary.jobs.related}</h2>
            <div className="job-list">
              {related.map((item) => (
                <JobCard
                  key={item.id}
                  job={item}
                  dictionary={dictionary}
                  locale={locale}
                  compact
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function JobSection({ number, title, body }: { number: string; title: string; body: string }) {
  return (
    <section className="job-copy-section">
      <div className="job-copy-heading">
        <span>{number}</span>
        <h2>{title}</h2>
      </div>
      {body.split(/\n{2,}/).map((paragraph) => (
        <p key={paragraph.slice(0, 40)}>{paragraph}</p>
      ))}
    </section>
  );
}

function safeJson(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function schemaEmploymentType(value: string) {
  const map: Record<string, string> = {
    full_time: "FULL_TIME",
    part_time: "PART_TIME",
    fixed_term: "CONTRACTOR",
    contract: "CONTRACTOR",
    temporary: "TEMPORARY",
    seasonal: "TEMPORARY",
    freelance: "CONTRACTOR",
    paid_internship: "INTERN",
  };
  return map[value] ?? "OTHER";
}
