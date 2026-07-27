import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

export default async function ApplicationsPage() {
  const [user, { locale }] = await Promise.all([
    requireUser("/dashboard/seeker/applications", ["seeker"]),
    getDictionary(),
  ]);
  const db = await ensureDatabase();
  const applications = await db
    .prepare(
      `SELECT a.id, a.status, a.stage, a.submitted_at AS submittedAt,
       a.updated_at AS updatedAt, j.title AS jobTitle, j.slug AS jobSlug,
       o.name AS organizationName, o.name_en AS organizationNameEn
       FROM applications a JOIN jobs j ON j.id = a.job_id
       JOIN organizations o ON o.id = j.organization_id
       WHERE a.seeker_user_id = ?
       ORDER BY datetime(a.updated_at) DESC`,
    )
    .bind(user.id)
    .all<{
      id: string;
      status: string;
      stage: string;
      submittedAt: string | null;
      updatedAt: string;
      jobTitle: string;
      jobSlug: string;
      organizationName: string;
      organizationNameEn: string | null;
    }>();
  const en = locale === "en";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Applications</p>
          <h1>{en ? "Applications and timelines" : "申请与状态时间线"}</h1>
        </div>
        <Link className="button button-dark" href="/jobs">{en ? "Find jobs" : "搜索职位"}</Link>
      </header>
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <h2>{en ? "All applications" : "全部申请"}</h2>
          <span>{applications.results.length}</span>
        </div>
        {applications.results.length ? (
          <ul className="data-list application-list">
            {applications.results.map((application) => (
              <li key={application.id}>
                <div>
                  <h3>
                    <Link href={`/dashboard/seeker/applications/${application.id}`}>
                      {application.jobTitle}
                    </Link>
                  </h3>
                  <p>
                    {en && application.organizationNameEn
                      ? application.organizationNameEn
                      : application.organizationName}
                    {" · "}
                    {application.submittedAt
                      ? `${en ? "Submitted" : "提交于"} ${formatDate(application.submittedAt, locale)}`
                      : `${en ? "Draft updated" : "草稿更新于"} ${formatDate(application.updatedAt, locale)}`}
                  </p>
                </div>
                <div className="application-list-status">
                  <span className={`status-label status-${application.status}`}>
                    {statusLabel(application.status, en)}
                  </span>
                  {application.status === "submitted" && (
                    <span>{stageLabel(application.stage, en)}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state">
            <h2>{en ? "No applications yet" : "尚未创建申请"}</h2>
            <p>{en ? "Internal applications start from an open job page." : "你可以从公开职位详情页开始内部申请。"}</p>
          </div>
        )}
      </section>
    </>
  );
}

function statusLabel(status: string, en: boolean) {
  const labels: Record<string, [string, string]> = {
    draft: ["草稿", "Draft"],
    submitted: ["已提交", "Submitted"],
    withdrawn: ["已撤回", "Withdrawn"],
  };
  return labels[status]?.[en ? 1 : 0] ?? status;
}

function stageLabel(stage: string, en: boolean) {
  const labels: Record<string, [string, string]> = {
    new: ["新申请", "New"],
    reviewing: ["审核中", "Reviewing"],
    shortlisted: ["入围", "Shortlisted"],
    interview: ["面试", "Interview"],
    offer: ["录用意向", "Offer"],
    hired: ["已录用", "Hired"],
    rejected: ["未录用", "Rejected"],
    withdrawn: ["已撤回", "Withdrawn"],
  };
  return labels[stage]?.[en ? 1 : 0] ?? stage;
}
