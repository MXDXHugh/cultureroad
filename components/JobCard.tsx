import Link from "next/link";
import type { PublicJob } from "@/db/repository";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  employmentTypeLabel,
  formatDate,
  formatSalary,
  workModeLabel,
} from "@/lib/format";

export function JobCard({
  job,
  dictionary,
  locale,
  compact = false,
  showSummary = true,
}: {
  job: PublicJob;
  dictionary: Dictionary;
  locale: Locale;
  compact?: boolean;
  showSummary?: boolean;
}) {
  const organizationName =
    locale === "en" && job.organizationNameEn ? job.organizationNameEn : job.organizationName;
  const isExpired = job.status === "expired" || Boolean(job.isExpired);

  return (
    <article className={`job-card ${compact ? "job-card-compact" : ""}`}>
      <div className="job-card-topline">
        <p className="section-kicker">
          {job.featured ? `${dictionary.home.featured} · ` : ""}
          {locale === "en" ? job.functionEn : job.functionZh}
        </p>
        {job.organizationVerified === "verified" && (
          <span className="verified-label">
            <span aria-hidden="true">✓</span> {dictionary.jobs.verified}
          </span>
        )}
      </div>
      <div className="job-card-main">
        <div>
          <h3>
            <Link href={`/jobs/${job.slug}`}>{job.title}</Link>
          </h3>
          <p className="job-organization">{organizationName}</p>
        </div>
        <div className="job-card-pay">
          <span>{dictionary.jobs.salary}</span>
          <strong>
            {formatSalary(job.salaryMin, job.salaryMax, job.currency, job.payPeriod, locale)}
          </strong>
        </div>
      </div>
      <dl className="job-facts">
        <div>
          <dt>{locale === "en" ? "Location" : "地点"}</dt>
          <dd>
            {job.city ? `${job.city}, ` : ""}
            {job.country} · {workModeLabel(job.workMode, locale)}
          </dd>
        </div>
        <div>
          <dt>{locale === "en" ? "Type" : "类型"}</dt>
          <dd>{employmentTypeLabel(job.employmentType, locale)}</dd>
        </div>
        <div>
          <dt>{dictionary.jobs.posted}</dt>
          <dd>{formatDate(job.publishedAt, locale, false)}</dd>
        </div>
        <div>
          <dt>{dictionary.jobs.deadline}</dt>
          <dd>
            {isExpired ? dictionary.jobs.expired : formatDate(job.applicationDeadline, locale)}
          </dd>
        </div>
      </dl>
      {!compact && (
        <div className="job-card-footer">
          {showSummary && <p>{job.summary}</p>}
          <Link className="arrow-link" href={`/jobs/${job.slug}`}>
            {dictionary.jobs.viewJob} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      )}
    </article>
  );
}
