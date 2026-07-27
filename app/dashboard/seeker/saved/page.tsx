import Link from "next/link";
import { JobCard } from "@/components/JobCard";
import { ensureDatabase } from "@/db/bootstrap";
import type { PublicJob } from "@/db/repository";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

export default async function SavedJobsPage() {
  const [user, { locale, dictionary }] = await Promise.all([
    requireUser("/dashboard/seeker/saved", ["seeker"]),
    getDictionary(),
  ]);
  const db = await ensureDatabase();
  const saved = await db
    .prepare(
      `SELECT
       j.id, j.slug, j.organization_id AS organizationId, o.slug AS organizationSlug,
       o.name AS organizationName, o.name_en AS organizationNameEn,
       o.verification_status AS organizationVerified, o.discipline_id AS organizationDisciplineId,
       d.name_zh AS organizationDisciplineZh, d.name_en AS organizationDisciplineEn,
       o.organization_type AS organizationType, o.size_band AS organizationSize,
       o.country AS organizationCountry, o.city AS organizationCity, o.website_url AS organizationWebsite,
       o.summary AS organizationSummary, o.mission AS organizationMission,
       o.accessibility_statement AS organizationAccessibility, j.title, j.function_id AS functionId,
       f.name_zh AS functionZh, f.name_en AS functionEn, j.employment_type AS employmentType,
       j.experience_level AS experienceLevel, j.vacancy_count AS vacancyCount, j.country, j.city,
       j.work_mode AS workMode, j.weekly_hours AS weeklyHours, j.salary_min AS salaryMin,
       j.salary_max AS salaryMax, j.currency, j.pay_period AS payPeriod, j.published_at AS publishedAt,
       j.application_deadline AS applicationDeadline, j.expected_start_date AS expectedStartDate,
       j.summary, j.responsibilities, j.requirements, j.preferred_qualifications AS preferredQualifications,
       j.benefits, j.skills_json AS skillsJson, j.application_method AS applicationMethod,
       j.external_application_url AS externalApplicationUrl, j.application_email AS applicationEmail,
       j.hiring_process AS hiringProcess, j.visa_support AS visaSupport,
       j.accessibility_support AS accessibilitySupport, j.edi_statement AS ediStatement,
       j.status, j.featured
       FROM saved_jobs s JOIN jobs j ON j.id = s.job_id
       JOIN organizations o ON o.id = j.organization_id
       JOIN job_functions f ON f.id = j.function_id
       LEFT JOIN disciplines d ON d.id = o.discipline_id
       WHERE s.user_id = ? AND j.deleted_at IS NULL
       ORDER BY datetime(s.created_at) DESC`,
    )
    .bind(user.id)
    .all<PublicJob>();
  const en = locale === "en";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Saved jobs</p>
          <h1>{en ? "Roles worth returning to" : "收藏职位"}</h1>
        </div>
        <Link className="button button-dark" href="/jobs">{en ? "Find more" : "继续搜索"}</Link>
      </header>
      {saved.results.length ? (
        <div className="job-list">
          {saved.results.map((job) => (
            <JobCard key={job.id} job={job} dictionary={dictionary} locale={locale} compact />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>{en ? "Nothing saved yet" : "尚未收藏职位"}</h2>
          <p>{en ? "Save a role from its detail page." : "你可以在职位详情页收藏职位。"}</p>
          <Link className="button button-dark" href="/jobs">{en ? "Browse jobs" : "浏览职位"}</Link>
        </div>
      )}
    </>
  );
}
