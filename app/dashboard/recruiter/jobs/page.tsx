import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RecruiterJobsPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/recruiter/jobs", ["recruiter"]),
    getDictionary(),
    searchParams,
  ]);
  const status = typeof params.status === "string" ? params.status : "";
  const db = await ensureDatabase();
  const bindings: unknown[] = [user.id];
  const statusClause = status ? "AND j.status = ?" : "";
  if (status) bindings.push(status);
  const jobs = await db
    .prepare(
      `SELECT j.id, j.slug, j.title, j.status, j.application_deadline AS deadline,
       j.updated_at AS updatedAt, o.name AS organizationName, COUNT(a.id) AS applicationCount
       FROM jobs j JOIN organizations o ON o.id = j.organization_id
       JOIN organization_members m ON m.organization_id = o.id
       LEFT JOIN applications a ON a.job_id = j.id AND a.status = 'submitted'
       WHERE m.user_id = ? AND m.accepted_at IS NOT NULL ${statusClause}
       GROUP BY j.id ORDER BY datetime(j.updated_at) DESC`,
    )
    .bind(...bindings)
    .all<{
      id: string;
      slug: string;
      title: string;
      status: string;
      deadline: string;
      updatedAt: string;
      organizationName: string;
      applicationCount: number;
    }>();
  const en = locale === "en";

  return (
    <>
      <header className="dashboard-header">
        <div><p className="section-kicker">Job management</p><h1>{en ? "Jobs across your organizations" : "职位管理"}</h1></div>
        <Link className="button button-dark" href="/dashboard/recruiter/jobs/new">{en ? "Create job" : "创建职位"}</Link>
      </header>
      <nav className="status-tabs" aria-label={en ? "Filter by status" : "按状态筛选"}>
        {["", "draft", "submitted", "under_review", "changes_requested", "published", "closed", "expired", "archived"].map((value) => (
          <Link key={value || "all"} href={value ? `/dashboard/recruiter/jobs?status=${value}` : "/dashboard/recruiter/jobs"} aria-current={status === value ? "page" : undefined}>
            {value || (en ? "All" : "全部")}
          </Link>
        ))}
      </nav>
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Job records" : "职位记录"}</h2><span>{jobs.results.length}</span></div>
        {jobs.results.length ? (
          <ul className="data-list recruiter-job-list">
            {jobs.results.map((job) => (
              <li key={job.id}>
                <div>
                  <h3><Link href={`/dashboard/recruiter/jobs/${job.id}/preview`}>{job.title}</Link></h3>
                  <p>{job.organizationName} · {en ? "Updated" : "更新于"} {formatDate(job.updatedAt, locale)} · {job.applicationCount} {en ? "applications" : "份申请"}</p>
                </div>
                <div className="data-actions">
                  <span className={`status-label status-${job.status}`}>{job.status}</span>
                  <Link href={`/dashboard/recruiter/jobs/${job.id}/preview`}>{en ? "Preview" : "预览"} →</Link>
                </div>
              </li>
            ))}
          </ul>
        ) : <div className="empty-state"><h2>{en ? "No jobs in this state" : "此状态下没有职位"}</h2></div>}
      </section>
    </>
  );
}
