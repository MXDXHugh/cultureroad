import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

export default async function AdminDashboardPage() {
  const [user, { locale }] = await Promise.all([
    requireUser("/dashboard/admin", ["admin"]),
    getDictionary(),
  ]);
  const db = await ensureDatabase();
  const [metrics, organizationQueue, jobQueue, reports, taxonomies, audit, orders, resources] =
    await Promise.all([
      db
        .prepare(
          `SELECT
           (SELECT COUNT(*) FROM jobs WHERE datetime(created_at) >= datetime('now', '-30 days')) AS newJobs,
           (SELECT COUNT(*) FROM jobs WHERE status = 'published' AND datetime(application_deadline) > datetime('now')) AS activeJobs,
           (SELECT COUNT(*) FROM organizations WHERE deleted_at IS NULL) AS organizations,
           (SELECT COUNT(*) FROM applications WHERE status = 'submitted') AS applications,
           (SELECT ROUND(AVG((julianday(resolved_at) - julianday(created_at)) * 24), 1)
              FROM moderation_cases WHERE resolved_at IS NOT NULL) AS reviewHours`,
        )
        .first<{ newJobs: number; activeJobs: number; organizations: number; applications: number; reviewHours: number | null }>(),
      db
        .prepare(
          `SELECT r.id AS requestId, r.organization_id AS organizationId, r.registration_info AS registrationInfo,
           r.submitted_at AS submittedAt, o.name, o.website_url AS websiteUrl,
           o.email_domain AS emailDomain, o.is_cultural_sector AS isCulturalSector,
           (SELECT COUNT(*) FROM organization_verification_documents d WHERE d.request_id = r.id) AS documentCount
           FROM organization_verification_requests r JOIN organizations o ON o.id = r.organization_id
           WHERE r.status = 'pending' ORDER BY datetime(r.submitted_at) ASC`,
        )
        .all<{
          requestId: string; organizationId: string; registrationInfo: string; submittedAt: string;
          name: string; websiteUrl: string; emailDomain: string; isCulturalSector: number; documentCount: number;
        }>(),
      db
        .prepare(
          `SELECT j.id, j.title, j.status, j.salary_min AS salaryMin, j.salary_max AS salaryMax,
           j.currency, j.pay_period AS payPeriod, j.application_deadline AS deadline,
           o.name AS organizationName, o.verification_status AS organizationVerification,
           c.risk_flags_json AS riskFlagsJson, c.id AS caseId
           FROM jobs j JOIN organizations o ON o.id = j.organization_id
           LEFT JOIN moderation_cases c ON c.target_type = 'job' AND c.target_id = j.id
           WHERE j.status IN ('submitted','under_review')
           ORDER BY datetime(j.updated_at) ASC`,
        )
        .all<{
          id: string; title: string; status: string; salaryMin: number; salaryMax: number;
          currency: string; payPeriod: string; deadline: string; organizationName: string;
          organizationVerification: string; riskFlagsJson: string | null; caseId: string | null;
        }>(),
      db
        .prepare(
          `SELECT id, target_type AS targetType, target_id AS targetId, reason_code AS reasonCode,
           details, status, created_at AS createdAt FROM reports
           WHERE status IN ('open','reviewing','appealed') ORDER BY datetime(created_at) ASC`,
        )
        .all<{ id: string; targetType: string; targetId: string; reasonCode: string; details: string; status: string; createdAt: string }>(),
      Promise.all([
        db.prepare("SELECT id, slug, name_zh AS nameZh, name_en AS nameEn, sort_order AS sortOrder, is_active AS isActive FROM disciplines ORDER BY sort_order").all(),
        db.prepare("SELECT id, slug, name_zh AS nameZh, name_en AS nameEn, sort_order AS sortOrder, is_active AS isActive FROM job_functions ORDER BY sort_order").all(),
      ]),
      db
        .prepare(
          `SELECT a.id, a.action, a.target_type AS targetType, a.target_id AS targetId,
           a.actor_type AS actorType, a.created_at AS createdAt, p.display_name AS actorName
           FROM audit_logs a LEFT JOIN user_profiles p ON p.user_id = a.actor_user_id
           ORDER BY datetime(a.created_at) DESC LIMIT 25`,
        )
        .all<{ id: string; action: string; targetType: string; targetId: string | null; actorType: string; createdAt: string; actorName: string | null }>(),
      db.prepare("SELECT status, COUNT(*) AS count FROM orders GROUP BY status").all<{ status: string; count: number }>(),
      db.prepare("SELECT status, COUNT(*) AS count FROM resources GROUP BY status").all<{ status: string; count: number }>(),
    ]);
  const en = locale === "en";
  const [disciplines, functions] = taxonomies;

  return (
    <>
      <header className="dashboard-header">
        <div><p className="section-kicker">Platform administration</p><h1>{en ? "Human review and platform integrity" : "人工审核与平台治理"}</h1></div>
        <p>{user.displayName}</p>
      </header>
      <section className="metric-grid admin-metrics">
        <article><span>{en ? "New jobs · 30d" : "30 天新增职位"}</span><strong>{Number(metrics?.newJobs ?? 0)}</strong></article>
        <article><span>{en ? "Active jobs" : "有效职位"}</span><strong>{Number(metrics?.activeJobs ?? 0)}</strong></article>
        <article><span>{en ? "Organizations" : "组织"}</span><strong>{Number(metrics?.organizations ?? 0)}</strong></article>
        <article><span>{en ? "Applications" : "申请"}</span><strong>{Number(metrics?.applications ?? 0)}</strong></article>
        <article><span>{en ? "Avg review hours" : "平均审核时长"}</span><strong>{metrics?.reviewHours ?? "—"}</strong></article>
      </section>

      <section className="dashboard-panel admin-queue" id="organizations">
        <div className="dashboard-panel-heading"><h2>{en ? "Organization verification queue" : "组织验证队列"}</h2><span>{organizationQueue.results.length}</span></div>
        {organizationQueue.results.map((organization) => (
          <article key={organization.requestId} className="review-card">
            <div className="review-card-main">
              <p className="section-kicker">Organization</p>
              <h3>{organization.name}</h3>
              <dl>
                <div><dt>{en ? "Website" : "网站"}</dt><dd><a href={organization.websiteUrl} target="_blank" rel="noopener noreferrer">{organization.websiteUrl} ↗</a></dd></div>
                <div><dt>{en ? "Email domain" : "邮箱域名"}</dt><dd>{organization.emailDomain}</dd></div>
                <div><dt>{en ? "Cultural sector" : "文化行业组织"}</dt><dd>{organization.isCulturalSector ? (en ? "Yes" : "是") : (en ? "No" : "否")}</dd></div>
                <div>
                  <dt>{en ? "Private documents" : "私有材料"}</dt>
                  <dd>
                    {organization.documentCount}
                    {organization.documentCount > 0 ? (
                      <> · <a href={`/api/private-files/verification/${organization.requestId}`} target="_blank" rel="noreferrer">{en ? "secure view" : "安全查看"}</a></>
                    ) : null}
                  </dd>
                </div>
              </dl>
              <p>{organization.registrationInfo}</p>
            </div>
            <form action={`/api/admin/organizations/${organization.organizationId}/review`} method="post">
              <div className="form-field"><label htmlFor={`org-reason-${organization.organizationId}`}>{en ? "Required decision reason" : "审核理由（必填）"}</label><textarea id={`org-reason-${organization.organizationId}`} name="reason" required /></div>
              <div className="review-actions">
                <button className="button button-outline" name="action" value="needs_information" type="submit">{en ? "Request information" : "要求补充"}</button>
                <button className="button button-outline" name="action" value="reject" type="submit">{en ? "Reject" : "拒绝"}</button>
                <button className="button button-accent" name="action" value="approve" type="submit">{en ? "Verify organization" : "批准验证"}</button>
              </div>
            </form>
          </article>
        ))}
        {!organizationQueue.results.length && <div className="queue-empty">{en ? "Queue clear." : "当前队列已清空。"}</div>}
      </section>

      <section className="dashboard-panel admin-queue" id="jobs">
        <div className="dashboard-panel-heading"><h2>{en ? "Job review queue" : "职位审核队列"}</h2><span>{jobQueue.results.length}</span></div>
        {jobQueue.results.map((job) => {
          const flags = safeFlags(job.riskFlagsJson);
          return (
            <article key={job.id} className="review-card">
              <div className="review-card-main">
                <p className="section-kicker">{job.status}</p>
                <h3>{job.title}</h3>
                <p>{job.organizationName} · {job.salaryMin}–{job.salaryMax} {job.currency}/{job.payPeriod} · {en ? "Closes" : "截止"} {formatDate(job.deadline, locale)}</p>
                <p className={`status-label status-${job.organizationVerification}`}>{en ? "Organization" : "组织"}: {job.organizationVerification}</p>
                {flags.length > 0 && <ul className="risk-list">{flags.map((flag, index) => <li key={index}><strong>{String(flag.code)}</strong><span>{String(flag.message)}</span></li>)}</ul>}
              </div>
              <form action={`/api/admin/jobs/${job.id}/review`} method="post">
                <div className="form-field"><label htmlFor={`job-reason-${job.id}`}>{en ? "Required decision reason" : "审核理由（必填）"}</label><textarea id={`job-reason-${job.id}`} name="reason" required /></div>
                <div className="review-actions">
                  <button className="button button-outline" name="action" value="changes_requested" type="submit">{en ? "Request changes" : "要求修改"}</button>
                  <button className="button button-outline" name="action" value="reject" type="submit">{en ? "Reject" : "拒绝"}</button>
                  <button className="button button-accent" name="action" value="approve" type="submit">{en ? "Approve and publish" : "批准并发布"}</button>
                </div>
              </form>
            </article>
          );
        })}
        {!jobQueue.results.length && <div className="queue-empty">{en ? "Queue clear." : "当前队列已清空。"}</div>}
      </section>

      <section className="dashboard-panel admin-queue" id="reports">
        <div className="dashboard-panel-heading"><h2>{en ? "Reports and appeals" : "举报与申诉"}</h2><span>{reports.results.length}</span></div>
        {reports.results.map((report) => (
          <article key={report.id} className="review-card review-card-compact">
            <div><p className="section-kicker">{report.reasonCode}</p><h3>{report.targetType} · {report.targetId}</h3><p>{report.details}</p></div>
            <form action={`/api/admin/reports/${report.id}/review`} method="post">
              <div className="form-field"><label htmlFor={`report-reason-${report.id}`}>{en ? "Resolution reason" : "处理理由"}</label><textarea id={`report-reason-${report.id}`} name="reason" required /></div>
              <div className="review-actions"><button className="button button-outline" name="action" value="dismiss" type="submit">{en ? "Dismiss" : "驳回"}</button><button className="button button-accent" name="action" value="resolve" type="submit">{en ? "Resolve" : "解决"}</button></div>
            </form>
          </article>
        ))}
      </section>

      <section className="dashboard-panel" id="taxonomy">
        <div className="dashboard-panel-heading"><h2>{en ? "Managed taxonomy" : "分类字典管理"}</h2><span>{disciplines.results.length + functions.results.length}</span></div>
        <div className="taxonomy-grid">
          <TaxonomyTable title={en ? "Organization fields" : "组织领域"} table="disciplines" items={disciplines.results as TaxonomyItem[]} en={en} />
          <TaxonomyTable title={en ? "Job functions" : "职位职能"} table="job_functions" items={functions.results as TaxonomyItem[]} en={en} />
        </div>
      </section>

      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Content and commerce status" : "内容与商业化状态"}</h2></div>
        <div className="compact-stats">
          <p><strong>{en ? "Resources:" : "职业资源："}</strong> {resources.results.map((item) => `${item.status} ${item.count}`).join(" · ") || "0"}</p>
          <p><strong>{en ? "Orders:" : "支付订单："}</strong> {orders.results.map((item) => `${item.status} ${item.count}`).join(" · ") || (en ? "Payment feature disabled" : "支付功能默认关闭")}</p>
        </div>
      </section>

      <section className="dashboard-panel" id="audit">
        <div className="dashboard-panel-heading"><h2>{en ? "Recent audit log" : "最近审计日志"}</h2><span>{audit.results.length}</span></div>
        <ul className="audit-list">
          {audit.results.map((event) => <li key={event.id}><code>{event.action}</code><span>{event.targetType} {event.targetId}</span><span>{event.actorName ?? event.actorType}</span><time>{formatDate(event.createdAt, locale)}</time></li>)}
        </ul>
      </section>
    </>
  );
}

type TaxonomyItem = { id: string; slug: string; nameZh: string; nameEn: string; sortOrder: number; isActive: number };

function TaxonomyTable({ title, table, items, en }: { title: string; table: string; items: TaxonomyItem[]; en: boolean }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <span>{item.sortOrder}</span>
            <strong>{en ? item.nameEn : item.nameZh}</strong>
            <code>{item.slug}</code>
            <form action="/api/admin/taxonomy" method="post">
              <input type="hidden" name="table" value={table} />
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="isActive" value={item.isActive ? "0" : "1"} />
              <button className="text-button" type="submit">{item.isActive ? (en ? "Disable" : "停用") : (en ? "Enable" : "启用")}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}

function safeFlags(value: string | null) {
  try {
    const flags = JSON.parse(value ?? "[]");
    return Array.isArray(flags) ? (flags as Array<Record<string, unknown>>) : [];
  } catch {
    return [];
  }
}
