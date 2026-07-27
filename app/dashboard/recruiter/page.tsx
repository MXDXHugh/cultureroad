import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

export default async function RecruiterDashboardPage() {
  const [user, { locale }] = await Promise.all([
    requireUser("/dashboard/recruiter", ["recruiter"]),
    getDictionary(),
  ]);
  const db = await ensureDatabase();
  const organizations = await db
    .prepare(
      `SELECT o.id, o.slug, o.name, o.verification_status AS verificationStatus, m.role
       FROM organization_members m JOIN organizations o ON o.id = m.organization_id
       WHERE m.user_id = ? AND m.accepted_at IS NOT NULL AND o.deleted_at IS NULL
       ORDER BY o.name`,
    )
    .bind(user.id)
    .all<{ id: string; slug: string; name: string; verificationStatus: string; role: string }>();
  const orgIds = organizations.results.map((organization) => organization.id);
  const metrics = orgIds.length
    ? await db
        .prepare(
          `SELECT
           SUM(CASE WHEN j.status = 'published' THEN 1 ELSE 0 END) AS openJobs,
           SUM(CASE WHEN j.status = 'published' AND datetime(j.application_deadline) <= datetime('now', '+14 days') THEN 1 ELSE 0 END) AS closingSoon,
           COUNT(a.id) AS applications,
           SUM(CASE WHEN a.stage = 'new' AND a.status = 'submitted' THEN 1 ELSE 0 END) AS pending
           FROM jobs j LEFT JOIN applications a ON a.job_id = j.id
           WHERE j.organization_id IN (${orgIds.map(() => "?").join(",")})`,
        )
        .bind(...orgIds)
        .first<{ openJobs: number; closingSoon: number; applications: number; pending: number }>()
    : null;
  const en = locale === "en";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Recruiter workspace</p>
          <h1>{en ? "Recruiting overview" : "招聘概览"}</h1>
        </div>
        <Link className="button button-dark" href="/dashboard/recruiter/jobs/new">
          {en ? "Create a job" : "创建职位"}
        </Link>
      </header>
      {!organizations.results.length ? (
        <div className="onboarding-panel">
          <span className="index-number">01</span>
          <h2>{en ? "Create or join an organization first." : "先创建或加入一个组织。"}</h2>
          <p>
            {en
              ? "Organization identity is reviewed before any job can be published."
              : "任何职位公开前，组织都必须完成真实性审核。"}
          </p>
          <Link className="button button-accent" href="/dashboard/recruiter/organization">
            {en ? "Create organization" : "创建组织"}
          </Link>
        </div>
      ) : (
        <>
          <section className="metric-grid">
            <article><span>{en ? "Open jobs" : "开放职位"}</span><strong>{Number(metrics?.openJobs ?? 0)}</strong></article>
            <article><span>{en ? "Closing soon" : "即将截止"}</span><strong>{Number(metrics?.closingSoon ?? 0)}</strong></article>
            <article><span>{en ? "Applications" : "申请总数"}</span><strong>{Number(metrics?.applications ?? 0)}</strong></article>
            <article><span>{en ? "New applications" : "待处理申请"}</span><strong>{Number(metrics?.pending ?? 0)}</strong></article>
          </section>
          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <h2>{en ? "Your organizations" : "你的组织"}</h2>
              <Link href="/dashboard/recruiter/organization">{en ? "Manage" : "管理"} →</Link>
            </div>
            <ul className="data-list">
              {organizations.results.map((organization) => (
                <li key={organization.id}>
                  <div>
                    <h3>{organization.name}</h3>
                    <p>{en ? "Your role" : "你的角色"}: {organization.role}</p>
                  </div>
                  <span className={`status-label status-${organization.verificationStatus}`}>
                    {verificationLabel(organization.verificationStatus, en)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}

function verificationLabel(value: string, en: boolean) {
  const labels: Record<string, [string, string]> = {
    not_submitted: ["未提交验证", "Not submitted"],
    pending: ["待审核", "Pending review"],
    needs_information: ["需要补充材料", "Needs information"],
    verified: ["已验证", "Verified"],
    rejected: ["已拒绝", "Rejected"],
    suspended: ["已暂停", "Suspended"],
  };
  return labels[value]?.[en ? 1 : 0] ?? value;
}
