import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminDashboardPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/admin", ["admin"]),
    getDictionary(),
    searchParams,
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
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const [userSearch, organizationSearch, jobSearch] = query
    ? await Promise.all([
        db
          .prepare(
            `SELECT u.id, u.email, u.role, u.status, p.display_name AS displayName
             FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
             WHERE u.email LIKE ? ESCAPE '\\' OR p.display_name LIKE ? ESCAPE '\\'
             ORDER BY datetime(u.created_at) DESC LIMIT 25`,
          )
          .bind(pattern, pattern)
          .all<{ id: string; email: string; role: string; status: string; displayName: string | null }>(),
        db
          .prepare(
            `SELECT id, name, slug, verification_status AS verificationStatus
             FROM organizations WHERE id = ? OR name LIKE ? ESCAPE '\\' OR slug LIKE ? ESCAPE '\\'
             ORDER BY datetime(updated_at) DESC LIMIT 25`,
          )
          .bind(query, pattern, pattern)
          .all<{ id: string; name: string; slug: string; verificationStatus: string }>(),
        db
          .prepare(
            `SELECT j.id, j.title, j.slug, j.status, j.featured, o.name AS organizationName
             FROM jobs j JOIN organizations o ON o.id = j.organization_id
             WHERE j.id = ? OR j.title LIKE ? ESCAPE '\\' OR j.slug LIKE ? ESCAPE '\\'
               OR o.name LIKE ? ESCAPE '\\'
             ORDER BY datetime(j.updated_at) DESC LIMIT 25`,
          )
          .bind(query, pattern, pattern, pattern)
          .all<{
            id: string;
            title: string;
            slug: string;
            status: string;
            featured: number;
            organizationName: string;
          }>(),
      ])
    : [{ results: [] }, { results: [] }, { results: [] }];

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

      <section className="dashboard-panel" id="search">
        <div className="dashboard-panel-heading"><h2>{en ? "Platform search and interventions" : "用户、组织与职位搜索"}</h2></div>
        <form className="pipeline-filters" action="/dashboard/admin" method="get">
          <div className="form-field"><label htmlFor="adminSearch">{en ? "Name, email, slug or exact ID" : "名称、邮箱、slug 或精确 ID"}</label><input id="adminSearch" name="q" defaultValue={query} /></div>
          <button className="button button-dark" type="submit">{en ? "Search" : "搜索"}</button>
        </form>
        {query && (
          <div className="admin-search-results">
            <section>
              <h3>{en ? "Users" : "用户"}</h3>
              <ul className="data-list">{userSearch.results.map((item) => <li key={item.id}><div><strong>{item.displayName ?? item.email}</strong><p>{item.email} · {item.role} · {item.status}</p></div><code>{item.id}</code></li>)}</ul>
            </section>
            <section>
              <h3>{en ? "Organizations" : "组织"}</h3>
              <ul className="data-list">
                {organizationSearch.results.map((item) => (
                  <li key={item.id}>
                    <div><strong>{item.name}</strong><p>{item.slug} · {item.verificationStatus}</p></div>
                    <form action={`/api/admin/organizations/${item.id}/moderate`} method="post">
                      <div className="form-field"><label className="sr-only" htmlFor={`org-moderation-${item.id}`}>{en ? "Reason" : "理由"}</label><input id={`org-moderation-${item.id}`} name="reason" placeholder={en ? "Required reason" : "必填理由"} minLength={5} required /></div>
                      {item.verificationStatus === "verified" ? <button className="text-button" name="action" value="suspend" type="submit">{en ? "Suspend" : "暂停验证"}</button> : item.verificationStatus === "suspended" ? <button className="text-button" name="action" value="restore" type="submit">{en ? "Restore after review" : "复核后恢复"}</button> : null}
                    </form>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3>{en ? "Jobs" : "职位"}</h3>
              <ul className="data-list">
                {jobSearch.results.map((item) => (
                  <li key={item.id}>
                    <div><strong>{item.title}</strong><p>{item.organizationName} · {item.status} · {item.featured ? (en ? "Featured" : "精选") : (en ? "Standard" : "普通")}</p></div>
                    <div className="resume-actions">
                      {item.status === "published" && (
                        <>
                          <details className="inline-details">
                            <summary>{en ? "Feature placement" : "设置精选"}</summary>
                            <form action={`/api/admin/jobs/${item.id}/featured`} method="post">
                              <input type="hidden" name="action" value="enable" />
                              <div className="form-field"><label htmlFor={`featured-start-${item.id}`}>{en ? "Starts" : "开始时间"}</label><input id={`featured-start-${item.id}`} name="startsAt" type="datetime-local" required /></div>
                              <div className="form-field"><label htmlFor={`featured-end-${item.id}`}>{en ? "Ends" : "结束时间"}</label><input id={`featured-end-${item.id}`} name="endsAt" type="datetime-local" required /></div>
                              <button className="button button-outline" type="submit">{en ? "Schedule feature" : "安排精选"}</button>
                            </form>
                          </details>
                          <form action={`/api/admin/jobs/${item.id}/moderate`} method="post">
                            <input type="hidden" name="action" value="suspend" />
                            <div className="form-field"><label className="sr-only" htmlFor={`job-suspend-${item.id}`}>{en ? "Suspension reason" : "暂停理由"}</label><input id={`job-suspend-${item.id}`} name="reason" placeholder={en ? "Required reason" : "必填理由"} minLength={5} required /></div>
                            <button className="text-button" type="submit">{en ? "Suspend" : "暂停"}</button>
                          </form>
                        </>
                      )}
                      {item.featured ? <form action={`/api/admin/jobs/${item.id}/featured`} method="post"><input type="hidden" name="action" value="disable" /><button className="text-button" type="submit">{en ? "End feature" : "结束精选"}</button></form> : null}
                      {item.status === "suspended" && <form action={`/api/admin/jobs/${item.id}/moderate`} method="post"><input type="hidden" name="action" value="restore_review" /><div className="form-field"><label className="sr-only" htmlFor={`job-restore-${item.id}`}>{en ? "Review reason" : "复核理由"}</label><input id={`job-restore-${item.id}`} name="reason" placeholder={en ? "Required reason" : "必填理由"} minLength={5} required /></div><button className="text-button" type="submit">{en ? "Return to review" : "进入复核"}</button></form>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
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

      <section className="dashboard-panel" id="content">
        <div className="dashboard-panel-heading"><h2>{en ? "Content and commerce status" : "内容与商业化状态"}</h2></div>
        <div className="compact-stats">
          <p><strong>{en ? "Resources:" : "职业资源："}</strong> {resources.results.map((item) => `${item.status} ${item.count}`).join(" · ") || "0"}</p>
          <p><strong>{en ? "Orders:" : "支付订单："}</strong> {orders.results.map((item) => `${item.status} ${item.count}`).join(" · ") || (en ? "Payment feature disabled" : "支付功能默认关闭")}</p>
        </div>
        <details className="inline-details">
          <summary>{en ? "Create career resource" : "创建职业资源"}</summary>
          <form className="dashboard-form compact-form" action="/api/admin/resources" method="post">
            <div className="form-row"><div className="form-field"><label htmlFor="resourceTitleZh">中文标题</label><input id="resourceTitleZh" name="titleZh" required /></div><div className="form-field"><label htmlFor="resourceTitleEn">English title</label><input id="resourceTitleEn" name="titleEn" required /></div></div>
            <div className="form-row"><div className="form-field"><label htmlFor="resourceExcerptZh">中文摘要</label><textarea id="resourceExcerptZh" name="excerptZh" minLength={20} required /></div><div className="form-field"><label htmlFor="resourceExcerptEn">English excerpt</label><textarea id="resourceExcerptEn" name="excerptEn" minLength={20} required /></div></div>
            <div className="form-row"><div className="form-field"><label htmlFor="resourceBodyZh">中文正文</label><textarea id="resourceBodyZh" name="bodyZh" minLength={80} required /></div><div className="form-field"><label htmlFor="resourceBodyEn">English body</label><textarea id="resourceBodyEn" name="bodyEn" minLength={80} required /></div></div>
            <div className="form-row"><div className="form-field"><label htmlFor="resourceAuthor">{en ? "Author" : "作者"}</label><input id="resourceAuthor" name="authorName" required /></div><div className="form-field"><label htmlFor="resourceStatus">{en ? "Status" : "状态"}</label><select id="resourceStatus" name="status"><option value="draft">{en ? "Draft" : "草稿"}</option><option value="published">{en ? "Publish" : "发布"}</option></select></div></div>
            <button className="button button-accent" type="submit">{en ? "Save resource" : "保存资源"}</button>
          </form>
        </details>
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
            <details className="inline-details">
              <summary>{en ? "Edit" : "编辑"}</summary>
              <form action="/api/admin/taxonomy" method="post">
                <input type="hidden" name="operation" value="update" />
                <input type="hidden" name="table" value={table} />
                <input type="hidden" name="id" value={item.id} />
                <div className="form-field"><label htmlFor={`taxonomy-zh-${item.id}`}>中文</label><input id={`taxonomy-zh-${item.id}`} name="nameZh" defaultValue={item.nameZh} required /></div>
                <div className="form-field"><label htmlFor={`taxonomy-en-${item.id}`}>English</label><input id={`taxonomy-en-${item.id}`} name="nameEn" defaultValue={item.nameEn} required /></div>
                <div className="form-field"><label htmlFor={`taxonomy-slug-${item.id}`}>Slug</label><input id={`taxonomy-slug-${item.id}`} name="slug" defaultValue={item.slug} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required /></div>
                <div className="form-field"><label htmlFor={`taxonomy-sort-${item.id}`}>{en ? "Order" : "排序"}</label><input id={`taxonomy-sort-${item.id}`} name="sortOrder" type="number" min="0" defaultValue={item.sortOrder} required /></div>
                <button className="button button-outline" type="submit">{en ? "Save taxonomy" : "保存分类"}</button>
              </form>
            </details>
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
